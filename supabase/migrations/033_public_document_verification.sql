-- Verificação pública de autenticidade por código (sem expor PII / LGPD).
CREATE OR REPLACE FUNCTION public.verify_document_by_code(p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_code TEXT := upper(trim(coalesce(p_code, '')));
  d public.documents;
  v_hash TEXT;
BEGIN
  IF length(v_code) < 4 OR length(v_code) > 64 THEN
    RETURN NULL;
  END IF;

  SELECT *
    INTO d
    FROM public.documents
   WHERE (upper(code) = v_code OR v_code = ANY(coalesce(legacy_codes, '{}')))
     AND deleted_at IS NULL
     AND coalesce(status, '') NOT IN ('draft', 'rascunho')
   LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  v_hash := encode(
    pg_catalog.sha256(
      convert_to(
        concat_ws(
          '|',
          d.code,
          coalesce(d.revision, 1)::text,
          coalesce(d.type, ''),
          coalesce(d.document_type, ''),
          coalesce(d.legal_data::text, d.form_data::text, '{}')
        ),
        'UTF8'
      )
    ),
    'hex'
  );

  RETURN jsonb_build_object(
    'code', d.code,
    'status', coalesce(d.status, 'finalizado'),
    'type', d.type,
    'document_type', d.document_type,
    'document_type_name', coalesce(d.document_type_name, d.template_name),
    'variant_name', d.variant_name,
    'revision', coalesce(d.revision, 1),
    'created_at', d.created_at,
    'updated_at', d.updated_at,
    'content_hash', v_hash
  );
END;
$$;

REVOKE ALL ON FUNCTION public.verify_document_by_code(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_document_by_code(TEXT) TO anon, authenticated, service_role;
