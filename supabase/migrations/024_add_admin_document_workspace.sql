-- Busca pelo conteúdo, sem controles internos do formulário.
CREATE OR REPLACE FUNCTION public.kriou_document_search_values(value JSONB)
RETURNS TEXT LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog, public AS $$
DECLARE item RECORD; result TEXT := ''; child JSONB;
BEGIN
  IF value IS NULL THEN RETURN ''; END IF;
  IF jsonb_typeof(value) = 'object' THEN
    FOR item IN SELECT * FROM jsonb_each(value) LOOP
      IF left(item.key, 1) <> '_' OR item.key = '_customCanvasBlocks' THEN
        result := result || ' ' || public.kriou_document_search_values(item.value);
      END IF;
    END LOOP;
    RETURN result;
  ELSIF jsonb_typeof(value) = 'array' THEN
    FOR child IN SELECT * FROM jsonb_array_elements(value) LOOP
      result := result || ' ' || public.kriou_document_search_values(child);
    END LOOP;
    RETURN result;
  END IF;
  RETURN coalesce(value #>> '{}', '');
END;
$$;
CREATE OR REPLACE FUNCTION public.kriou_search_normalize(value TEXT)
RETURNS TEXT LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  SELECT regexp_replace(translate(lower(coalesce(value, '')),
    'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn'), '[^a-z0-9@]', '', 'g');
$$;
ALTER TABLE public.documents ADD COLUMN IF NOT EXISTS search_text TEXT
  GENERATED ALWAYS AS (public.kriou_search_normalize(
    coalesce(title, '') || ' ' || coalesce(code, '') || ' ' ||
    public.kriou_document_search_values(form_data) || ' ' || public.kriou_document_search_values(legal_data))) STORED;

CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;
DO $$
DECLARE extension_schema TEXT;
BEGIN
  SELECT n.nspname INTO extension_schema FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace WHERE e.extname = 'pg_trgm';
  EXECUTE format('CREATE INDEX IF NOT EXISTS documents_search_text_trgm ON public.documents USING gin (search_text %I.gin_trgm_ops)', extension_schema);
END;
$$;

-- Versões são gravadas na mesma transação da edição, antes do UPDATE.
CREATE TABLE IF NOT EXISTS public.document_versions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  snapshot JSONB NOT NULL,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS document_versions_document_created ON public.document_versions(document_id, created_at DESC);
ALTER TABLE public.document_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.document_versions FROM anon, authenticated;
GRANT SELECT, INSERT ON public.document_versions TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.document_versions_id_seq TO service_role;

CREATE OR REPLACE FUNCTION public.kriou_admin_save_document(
  p_document_id UUID, p_actor_id UUID, p_expected_updated_at TIMESTAMPTZ, p_payload JSONB, p_reason TEXT
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE old_doc public.documents; saved_doc public.documents;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' OR NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = p_actor_id AND role = 'admin'
  ) THEN RAISE EXCEPTION 'Acesso administrativo obrigatório' USING ERRCODE = '42501'; END IF;
  IF length(trim(coalesce(p_reason, ''))) < 3 THEN
    RAISE EXCEPTION 'Informe o motivo da alteração' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO old_doc FROM public.documents WHERE id = p_document_id AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Documento não encontrado' USING ERRCODE = 'P0002'; END IF;
  IF p_expected_updated_at IS NULL OR old_doc.updated_at IS DISTINCT FROM p_expected_updated_at THEN
    RAISE EXCEPTION 'Este documento foi alterado. Reabra antes de salvar.' USING ERRCODE = '40001';
  END IF;
  IF jsonb_typeof(p_payload) <> 'object' OR p_payload IS NULL OR
     (SELECT count(*) FROM jsonb_object_keys(p_payload)) <> 2 OR
     NOT (p_payload ? 'title' AND p_payload ? 'data') OR
     jsonb_typeof(p_payload->'data') <> 'object' OR
     jsonb_typeof(p_payload->'title') <> 'string' OR length(trim(p_payload->>'title')) = 0 THEN
    RAISE EXCEPTION 'Conteúdo inválido' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.document_versions(document_id, owner_id, actor_id, snapshot, reason)
    VALUES(old_doc.id, old_doc.user_id, p_actor_id, to_jsonb(old_doc) - 'search_text', trim(p_reason));
  -- Não permite trocar proprietário, pagamento, código, tipo ou status.
  -- As regras existentes de edição de documentos pagos continuam ativas.
  UPDATE public.documents SET title = trim(p_payload->>'title'),
    form_data = CASE WHEN old_doc.type = 'resume' THEN p_payload->'data' ELSE old_doc.form_data END,
    legal_data = CASE WHEN old_doc.type <> 'resume' THEN p_payload->'data' ELSE old_doc.legal_data END,
    updated_at = clock_timestamp()
  WHERE id = old_doc.id RETURNING * INTO saved_doc;
  RETURN to_jsonb(saved_doc) - 'search_text';
END;
$$;
REVOKE ALL ON FUNCTION public.kriou_admin_save_document(UUID, UUID, TIMESTAMPTZ, JSONB, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.kriou_admin_save_document(UUID, UUID, TIMESTAMPTZ, JSONB, TEXT) TO service_role;
