CREATE TABLE public.document_tasks (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
 title TEXT NOT NULL CHECK(length(trim(title))>0), notes TEXT NOT NULL DEFAULT '', due_on DATE,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','in_progress','done')),
 created_by UUID DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.document_tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY document_tasks_read ON public.document_tasks FOR SELECT TO authenticated USING(owner_id=auth.uid() OR public.kriou_is_profile_admin());
CREATE POLICY document_tasks_insert ON public.document_tasks FOR INSERT TO authenticated WITH CHECK(owner_id=auth.uid() OR public.kriou_is_profile_admin());
CREATE POLICY document_tasks_update ON public.document_tasks FOR UPDATE TO authenticated USING(owner_id=auth.uid() OR public.kriou_is_profile_admin()) WITH CHECK(owner_id=auth.uid() OR public.kriou_is_profile_admin());
GRANT SELECT ON public.document_tasks TO authenticated;
GRANT INSERT(owner_id,document_id,title,notes,due_on,status) ON public.document_tasks TO authenticated;
GRANT UPDATE(title,notes,due_on,status) ON public.document_tasks TO authenticated;
GRANT ALL ON public.document_tasks TO service_role;
CREATE INDEX document_tasks_owner_status_due ON public.document_tasks(owner_id,status,due_on);
CREATE OR REPLACE FUNCTION public.kriou_check_document_task_owner()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$ BEGIN
 IF TG_OP='UPDATE' AND (NEW.owner_id IS DISTINCT FROM OLD.owner_id OR NEW.document_id IS DISTINCT FROM OLD.document_id OR NEW.created_by IS DISTINCT FROM OLD.created_by) THEN RAISE EXCEPTION 'A pendência deve permanecer no mesmo documento e cliente' USING ERRCODE='42501'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.documents WHERE id=NEW.document_id AND user_id=NEW.owner_id AND deleted_at IS NULL) THEN RAISE EXCEPTION 'Documento incompatível com o cliente' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.kriou_check_document_task_owner() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER check_document_task_owner BEFORE INSERT OR UPDATE ON public.document_tasks FOR EACH ROW EXECUTE FUNCTION public.kriou_check_document_task_owner();
CREATE TRIGGER document_tasks_updated_at BEFORE UPDATE ON public.document_tasks FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
