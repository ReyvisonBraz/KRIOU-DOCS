CREATE TABLE public.template_drafts (
 id TEXT PRIMARY KEY, definition JSONB NOT NULL CHECK(jsonb_typeof(definition)='object'),
 revision BIGINT NOT NULL DEFAULT 1, updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE public.template_publications (
 id TEXT PRIMARY KEY, definition JSONB NOT NULL CHECK(jsonb_typeof(definition)='object'),
 revision BIGINT NOT NULL, published_by UUID REFERENCES auth.users(id) ON DELETE SET NULL, published_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE public.template_publication_versions (
 template_id TEXT NOT NULL, revision BIGINT NOT NULL, definition JSONB NOT NULL, published_by UUID REFERENCES auth.users(id) ON DELETE SET NULL, published_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY(template_id,revision)
);
ALTER TABLE public.template_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.template_publications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.template_publication_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY template_drafts_admin_read ON public.template_drafts FOR SELECT TO authenticated USING(public.kriou_is_profile_admin());
CREATE POLICY template_catalog_read ON public.template_publications FOR SELECT TO anon,authenticated USING(true);
CREATE POLICY template_versions_admin_read ON public.template_publication_versions FOR SELECT TO authenticated USING(public.kriou_is_profile_admin());
GRANT SELECT ON public.template_publications TO anon,authenticated;
GRANT SELECT ON public.template_drafts,public.template_publication_versions TO authenticated;
GRANT ALL ON public.template_drafts,public.template_publications,public.template_publication_versions TO service_role;
CREATE OR REPLACE FUNCTION public.kriou_save_template_draft(p_id TEXT,p_definition JSONB,p_expected_revision BIGINT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE current_row public.template_drafts; saved public.template_drafts;
BEGIN
 IF NOT public.kriou_is_profile_admin() THEN RAISE EXCEPTION 'Acesso administrativo obrigatório' USING ERRCODE='42501'; END IF;
 IF nullif(trim(p_id),'') IS NULL OR jsonb_typeof(p_definition) IS DISTINCT FROM 'object' OR p_definition->>'id' IS DISTINCT FROM p_id OR nullif(trim(p_definition->>'name'),'') IS NULL THEN RAISE EXCEPTION 'Modelo inválido' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_id,42));
 SELECT * INTO current_row FROM public.template_drafts WHERE id=p_id FOR UPDATE;
 IF (FOUND AND current_row.revision IS DISTINCT FROM p_expected_revision) OR (NOT FOUND AND coalesce(p_expected_revision,0)<>0) THEN RAISE EXCEPTION 'O rascunho mudou. Reabra o modelo.' USING ERRCODE='40001'; END IF;
 INSERT INTO public.template_drafts(id,definition,revision,updated_by) VALUES(p_id,p_definition,1,auth.uid())
 ON CONFLICT(id) DO UPDATE SET definition=EXCLUDED.definition,revision=template_drafts.revision+1,updated_by=auth.uid(),updated_at=clock_timestamp()
 RETURNING * INTO saved;
 RETURN to_jsonb(saved);
END; $$;
CREATE OR REPLACE FUNCTION public.kriou_publish_template(p_id TEXT,p_expected_revision BIGINT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE draft public.template_drafts; published public.template_publications;
BEGIN
 IF NOT public.kriou_is_profile_admin() THEN RAISE EXCEPTION 'Acesso administrativo obrigatório' USING ERRCODE='42501'; END IF;
 SELECT * INTO draft FROM public.template_drafts WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR draft.revision IS DISTINCT FROM p_expected_revision THEN RAISE EXCEPTION 'O rascunho mudou. Salve e confira antes de publicar.' USING ERRCODE='40001'; END IF;
 IF jsonb_typeof(draft.definition->'documentBody') IS DISTINCT FROM 'object' OR jsonb_typeof(draft.definition->'variants') IS DISTINCT FROM 'array' OR jsonb_array_length(draft.definition->'variants')=0 THEN RAISE EXCEPTION 'Modelo sem estrutura válida' USING ERRCODE='22023'; END IF;
 INSERT INTO public.template_publication_versions(template_id,revision,definition,published_by) VALUES(draft.id,draft.revision,draft.definition,auth.uid()) ON CONFLICT DO NOTHING;
 INSERT INTO public.template_publications(id,definition,revision,published_by) VALUES(draft.id,draft.definition,draft.revision,auth.uid()) ON CONFLICT(id) DO UPDATE SET definition=EXCLUDED.definition,revision=EXCLUDED.revision,published_by=EXCLUDED.published_by,published_at=clock_timestamp() RETURNING * INTO published;
 RETURN to_jsonb(published);
END; $$;
REVOKE ALL ON FUNCTION public.kriou_save_template_draft(TEXT,JSONB,BIGINT),public.kriou_publish_template(TEXT,BIGINT) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.kriou_save_template_draft(TEXT,JSONB,BIGINT),public.kriou_publish_template(TEXT,BIGINT) TO authenticated;
