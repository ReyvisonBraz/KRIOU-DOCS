CREATE TABLE public.ai_review_requests (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),actor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,mode TEXT NOT NULL CHECK(mode IN ('review','extract')),created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.ai_review_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_review_requests FROM anon,authenticated;
GRANT SELECT,INSERT ON public.ai_review_requests TO service_role;
CREATE INDEX ai_review_requests_actor_date ON public.ai_review_requests(actor_id,created_at);
CREATE OR REPLACE FUNCTION public.kriou_reserve_ai_review(p_actor_id UUID,p_document_id UUID,p_mode TEXT)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE request_id UUID;
BEGIN
 IF coalesce(auth.role(),'')<>'service_role' THEN RAISE EXCEPTION 'Acesso negado' USING ERRCODE='42501'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.documents WHERE id=p_document_id AND deleted_at IS NULL AND (user_id=p_actor_id OR EXISTS(SELECT 1 FROM public.profiles WHERE id=p_actor_id AND role='admin'))) THEN RAISE EXCEPTION 'Documento não encontrado' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_actor_id::text,83));
 IF (SELECT count(*) FROM public.ai_review_requests WHERE actor_id=p_actor_id AND created_at>now()-interval '1 hour')>=10 THEN RAISE EXCEPTION 'Limite de análises atingido. Tente mais tarde.' USING ERRCODE='P0001'; END IF;
 INSERT INTO public.ai_review_requests(actor_id,document_id,mode) VALUES(p_actor_id,p_document_id,p_mode) RETURNING id INTO request_id;
 RETURN request_id;
END; $$;
REVOKE ALL ON FUNCTION public.kriou_reserve_ai_review(UUID,UUID,TEXT) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.kriou_reserve_ai_review(UUID,UUID,TEXT) TO service_role;
