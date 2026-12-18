-- Conflitos otimistas são erros de aplicação, não falhas de serialização.
-- O PostgREST pode repetir transações que retornam SQLSTATE 40001.
CREATE OR REPLACE FUNCTION public.kriou_admin_save_document(
  p_document_id UUID, p_actor_id UUID, p_expected_updated_at TIMESTAMPTZ, p_payload JSONB, p_reason TEXT
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE old_doc public.documents; saved_doc public.documents;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' OR NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = p_actor_id AND role = 'admin'
  ) THEN RAISE EXCEPTION 'Acesso administrativo obrigatório' USING ERRCODE = '42501'; END IF;
  IF length(trim(coalesce(p_reason, ''))) < 3 THEN RAISE EXCEPTION 'Informe o motivo da alteração' USING ERRCODE = '22023'; END IF;
  SELECT * INTO old_doc FROM public.documents WHERE id = p_document_id AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Documento não encontrado' USING ERRCODE = 'P0002'; END IF;
  IF p_expected_updated_at IS NULL OR old_doc.updated_at IS DISTINCT FROM p_expected_updated_at THEN
    RAISE EXCEPTION 'Este documento foi alterado. Reabra antes de salvar.' USING ERRCODE = 'P0001'; END IF;
  IF old_doc.status = 'assinado' THEN RAISE EXCEPTION 'Documento assinado exige nova versão contratual' USING ERRCODE = '22023'; END IF;
  IF jsonb_typeof(p_payload) <> 'object' OR p_payload IS NULL OR
     (SELECT count(*) FROM jsonb_object_keys(p_payload)) <> 2 OR
     NOT (p_payload ? 'title' AND p_payload ? 'data') OR jsonb_typeof(p_payload->'data') <> 'object' OR
     jsonb_typeof(p_payload->'title') <> 'string' OR length(trim(p_payload->>'title')) = 0 THEN
    RAISE EXCEPTION 'Conteúdo inválido' USING ERRCODE = '22023'; END IF;
  PERFORM set_config('kriou.actor_id', p_actor_id::text, true);
  PERFORM set_config('kriou.change_reason', trim(p_reason), true);
  UPDATE public.documents SET title = trim(p_payload->>'title'),
    form_data = CASE WHEN old_doc.type = 'resume' THEN p_payload->'data' ELSE old_doc.form_data END,
    legal_data = CASE WHEN old_doc.type <> 'resume' THEN p_payload->'data' ELSE old_doc.legal_data END,
    updated_at = clock_timestamp()
  WHERE id = old_doc.id RETURNING * INTO saved_doc;
  RETURN to_jsonb(saved_doc) - 'search_text';
END;
$$;

CREATE OR REPLACE FUNCTION public.kriou_restore_document_version(
  p_document_id UUID, p_version_id BIGINT, p_actor_id UUID, p_expected_updated_at TIMESTAMPTZ, p_reason TEXT
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE current_doc public.documents; historical JSONB; saved_doc public.documents;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501'; END IF;
  IF length(trim(coalesce(p_reason, ''))) < 3 THEN RAISE EXCEPTION 'Informe o motivo da restauração' USING ERRCODE = '22023'; END IF;
  SELECT * INTO current_doc FROM public.documents WHERE id = p_document_id AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Documento não encontrado' USING ERRCODE = 'P0002'; END IF;
  IF p_actor_id IS DISTINCT FROM current_doc.user_id AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_actor_id AND role = 'admin') THEN RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501'; END IF;
  IF p_expected_updated_at IS NULL OR current_doc.updated_at IS DISTINCT FROM p_expected_updated_at THEN
    RAISE EXCEPTION 'Documento alterado desde a abertura' USING ERRCODE = 'P0001'; END IF;
  IF current_doc.status = 'assinado' THEN RAISE EXCEPTION 'Documento assinado exige nova versão contratual' USING ERRCODE = '22023'; END IF;
  SELECT snapshot INTO historical FROM public.document_versions WHERE id = p_version_id AND document_id = p_document_id AND owner_id = current_doc.user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Versão não encontrada neste documento' USING ERRCODE = 'P0002'; END IF;
  IF historical->>'type' IS DISTINCT FROM current_doc.type THEN RAISE EXCEPTION 'Tipo de documento incompatível' USING ERRCODE = '22023'; END IF;
  PERFORM set_config('kriou.actor_id', p_actor_id::text, true);
  PERFORM set_config('kriou.change_reason', 'Restauração da versão ' || p_version_id || ': ' || trim(p_reason), true);
  UPDATE public.documents SET title = historical->>'title', form_data = historical->'form_data', legal_data = historical->'legal_data',
    template = historical->'template', template_id = historical->>'template_id', template_name = historical->>'template_name',
    document_type = historical->>'document_type', variant = historical->'variant', variant_id = historical->>'variant_id', variant_name = historical->>'variant_name',
    updated_at = clock_timestamp()
  WHERE id = current_doc.id RETURNING * INTO saved_doc;
  RETURN to_jsonb(saved_doc) - 'search_text';
END;
$$;
