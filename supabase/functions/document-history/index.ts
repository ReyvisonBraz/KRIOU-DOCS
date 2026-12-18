import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { authenticate, createAdminClient } from "../_shared/auth.ts";
import { handlePreflight, json } from "../_shared/http.ts";
import { AdminDocumentError, listAdminDocumentVersions, getAdminDocumentVersion, restoreAdminDocumentVersion } from "../_shared/adminDocuments.ts";
serve(async req => {
  const preflight = handlePreflight(req); if (preflight) return preflight;
  if (req.method !== 'POST') return json({ error: 'Método não permitido' }, 405);
  try {
    const db = createAdminClient(); const user = await authenticate(req, db);
    if (!user) return json({ error: 'Não autorizado' }, 401);
    const body = await req.json().catch(() => ({}));
    if (typeof body.documentId !== 'string') return json({ error: 'Documento inválido' }, 400);
    const { data: document, error } = await db.from('documents').select('id').eq('id', body.documentId).eq('user_id', user.id).is('deleted_at', null).maybeSingle();
    if (error || !document) return json({ error: 'Documento não encontrado' }, 404);
    if (body.action === 'versions') return json(await listAdminDocumentVersions(db, body));
    if (body.action === 'version') return json(await getAdminDocumentVersion(db, body));
    if (body.action === 'restore') return json(await restoreAdminDocumentVersion(db, body, user.id));
    return json({ error: 'Ação inválida' }, 400);
  } catch (error) {
    if (error instanceof AdminDocumentError) return json({ error: error.message }, error.status);
    return json({ error: 'Não foi possível consultar ou restaurar o histórico' }, 500);
  }
});
