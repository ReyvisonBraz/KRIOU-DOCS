ALTER TABLE public.documents ADD COLUMN IF NOT EXISTS revision INTEGER NOT NULL DEFAULT 1;
ALTER TABLE public.document_versions ADD COLUMN IF NOT EXISTS revision INTEGER;
ALTER TABLE public.document_versions ADD COLUMN IF NOT EXISTS actor_name TEXT;
ALTER TABLE public.document_versions ADD COLUMN IF NOT EXISTS actor_kind TEXT NOT NULL DEFAULT 'admin';

CREATE OR REPLACE FUNCTION public.kriou_capture_document_version()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE actor UUID; actor_label TEXT; kind TEXT; change_reason TEXT;
BEGIN
  IF OLD.status = 'assinado' AND ROW(OLD.title, OLD.form_data, OLD.legal_data, OLD.template, OLD.variant_id) IS DISTINCT FROM ROW(NEW.title, NEW.form_data, NEW.legal_data, NEW.template, NEW.variant_id) THEN
    RAISE EXCEPTION 'Documento assinado exige nova versão contratual' USING ERRCODE = '22023';
  END IF;
  IF ROW(OLD.title, OLD.form_data, OLD.legal_data, OLD.template, OLD.template_id, OLD.template_name,
         OLD.document_type, OLD.variant, OLD.variant_id, OLD.variant_name, OLD.archived, OLD.deleted_at)
     IS NOT DISTINCT FROM
     ROW(NEW.title, NEW.form_data, NEW.legal_data, NEW.template, NEW.template_id, NEW.template_name,
         NEW.document_type, NEW.variant, NEW.variant_id, NEW.variant_name, NEW.archived, NEW.deleted_at) THEN
    NEW.revision := OLD.revision;
    RETURN NEW;
  END IF;
  IF coalesce(auth.role(), '') = 'authenticated' THEN
    actor := auth.uid(); kind := 'owner'; change_reason := 'Edição pelo titular';
  ELSE
    actor := nullif(current_setting('kriou.actor_id', true), '')::uuid;
    kind := CASE WHEN actor IS NULL THEN 'system' WHEN actor = OLD.user_id THEN 'owner' ELSE 'admin' END;
    change_reason := coalesce(nullif(current_setting('kriou.change_reason', true), ''), 'Atualização do sistema');
  END IF;
  SELECT trim(coalesce(nome, '') || ' ' || coalesce(sobrenome, '')) INTO actor_label FROM public.profiles WHERE id = actor;
  INSERT INTO public.document_versions(document_id, owner_id, actor_id, actor_name, actor_kind, snapshot, revision, reason)
    VALUES(OLD.id, OLD.user_id, actor, coalesce(nullif(actor_label, ''), CASE WHEN kind = 'system' THEN 'Sistema' ELSE 'Usuário' END), kind,
           to_jsonb(OLD) - 'search_text', OLD.revision, change_reason);
  NEW.revision := OLD.revision + 1;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.kriou_capture_document_version() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS capture_document_version ON public.documents;
CREATE TRIGGER capture_document_version BEFORE UPDATE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.kriou_capture_document_version();

-- A versão passa a ser capturada pelo trigger em qualquer caminho de edição.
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
REVOKE ALL ON FUNCTION public.kriou_restore_document_version(UUID, BIGINT, UUID, TIMESTAMPTZ, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.kriou_restore_document_version(UUID, BIGINT, UUID, TIMESTAMPTZ, TEXT) TO service_role;
