CREATE TABLE IF NOT EXISTS public.client_records (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 kind TEXT NOT NULL CHECK (kind IN ('person','company','property')), name TEXT NOT NULL CHECK(length(trim(name)) > 0),
 data JSONB NOT NULL DEFAULT '{}' CHECK(jsonb_typeof(data)='object'),
 archived BOOLEAN NOT NULL DEFAULT false, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.client_records ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.kriou_is_profile_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
 SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id=auth.uid() AND role='admin');
$$;
REVOKE ALL ON FUNCTION public.kriou_is_profile_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kriou_is_profile_admin() TO authenticated;
CREATE POLICY client_records_read ON public.client_records FOR SELECT TO authenticated USING(owner_id=auth.uid() OR public.kriou_is_profile_admin());
CREATE POLICY client_records_insert ON public.client_records FOR INSERT TO authenticated WITH CHECK(owner_id=auth.uid() OR public.kriou_is_profile_admin());
CREATE POLICY client_records_update ON public.client_records FOR UPDATE TO authenticated USING(owner_id=auth.uid() OR public.kriou_is_profile_admin()) WITH CHECK(owner_id=auth.uid() OR public.kriou_is_profile_admin());
GRANT SELECT,INSERT,UPDATE ON public.client_records TO authenticated;
GRANT ALL ON public.client_records TO service_role;
CREATE INDEX client_records_owner_kind ON public.client_records(owner_id,kind,archived);
CREATE TRIGGER client_records_updated_at BEFORE UPDATE ON public.client_records FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE OR REPLACE FUNCTION public.kriou_preserve_client_record_owner()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path=pg_catalog AS $$ BEGIN
 IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN RAISE EXCEPTION 'O cadastro deve permanecer no mesmo cliente' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER preserve_client_record_owner BEFORE UPDATE ON public.client_records FOR EACH ROW EXECUTE FUNCTION public.kriou_preserve_client_record_owner();
