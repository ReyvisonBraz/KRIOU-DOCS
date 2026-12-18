CREATE SEQUENCE IF NOT EXISTS public.kriou_document_code_seq;
ALTER TABLE public.documents ADD COLUMN IF NOT EXISTS legacy_codes TEXT[] NOT NULL DEFAULT '{}';
CREATE OR REPLACE FUNCTION public.kriou_next_document_code(kind TEXT)
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE prefix TEXT; candidate TEXT;
BEGIN
  prefix := CASE kind WHEN 'resume' THEN 'CV' WHEN 'compra-venda' THEN 'CB' WHEN 'locacao' THEN 'LC'
    WHEN 'procuracao' THEN 'PR' WHEN 'comodato' THEN 'CM' WHEN 'doacao' THEN 'DC' WHEN 'recibo' THEN 'RC'
    WHEN 'uniao-estavel' THEN 'UE' WHEN 'autorizacao-viagem' THEN 'AV' WHEN 'permuta' THEN 'PM' WHEN 'prestacao-servicos' THEN 'PS' ELSE 'DC' END;
  LOOP
    candidate := 'KRD-' || prefix || '-' || lpad(nextval('public.kriou_document_code_seq')::text, 9, '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.documents WHERE code = candidate);
  END LOOP;
  RETURN candidate;
END;
$$;
REVOKE ALL ON FUNCTION public.kriou_next_document_code(TEXT) FROM PUBLIC, anon, authenticated;
-- Mantém códigos únicos antigos. Códigos ausentes/duplicados recebem um código
-- global; o anterior permanece pesquisável como referência legada.
DO $$
DECLARE item RECORD;
BEGIN
  FOR item IN SELECT id, code, coalesce(document_type, type) AS kind FROM public.documents d
    WHERE nullif(trim(code), '') IS NULL OR (SELECT count(*) FROM public.documents other WHERE other.code = d.code) > 1
  LOOP
    UPDATE public.documents SET legacy_codes = CASE WHEN nullif(item.code, '') IS NULL THEN legacy_codes ELSE array_append(legacy_codes, item.code) END,
      code = public.kriou_next_document_code(item.kind) WHERE id = item.id;
  END LOOP;
END;
$$;
CREATE UNIQUE INDEX IF NOT EXISTS documents_code_unique ON public.documents(code);
CREATE OR REPLACE FUNCTION public.kriou_assign_document_code()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.code := public.kriou_next_document_code(coalesce(NEW.document_type, NEW.type)); NEW.legacy_codes := '{}';
  ELSIF NEW.code IS DISTINCT FROM OLD.code OR NEW.legacy_codes IS DISTINCT FROM OLD.legacy_codes THEN
    RAISE EXCEPTION 'O código do documento é permanente' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.kriou_assign_document_code() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER assign_document_code BEFORE INSERT OR UPDATE ON public.documents FOR EACH ROW EXECUTE FUNCTION public.kriou_assign_document_code();
CREATE OR REPLACE FUNCTION public.kriou_search_aliases(value TEXT[])
RETURNS TEXT LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$ SELECT coalesce(array_to_string(value, ' '), '') $$;
-- Recalcula a busca incluindo códigos anteriores, sem expor controles internos.
DROP INDEX IF EXISTS public.documents_search_text_trgm;
ALTER TABLE public.documents DROP COLUMN search_text;
ALTER TABLE public.documents ADD COLUMN search_text TEXT GENERATED ALWAYS AS (
 public.kriou_search_normalize(coalesce(title,'') || ' ' || coalesce(code,'') || ' ' ||
 public.kriou_search_aliases(legacy_codes) || ' ' ||
 public.kriou_document_search_values(form_data) || ' ' || public.kriou_document_search_values(legal_data))) STORED;
DO $$ DECLARE extension_schema TEXT; BEGIN
 SELECT n.nspname INTO extension_schema FROM pg_extension e JOIN pg_namespace n ON n.oid=e.extnamespace WHERE e.extname='pg_trgm';
 EXECUTE format('CREATE INDEX documents_search_text_trgm ON public.documents USING gin (search_text %I.gin_trgm_ops)', extension_schema);
END; $$;
