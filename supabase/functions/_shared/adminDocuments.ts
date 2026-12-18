// A autenticação e o papel admin são conferidos no handler antes de cada ação.
// deno-lint-ignore no-explicit-any
type Client = any;
type Params = Record<string, unknown>;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export class AdminDocumentError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
function id(value: unknown) {
  if (typeof value !== 'string' || !uuid.test(value)) throw new AdminDocumentError('Identificador inválido');
  return value;
}
export function normalizeDocumentQuery(value: unknown) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9@]/g, '');
}
const fields = 'id,user_id,title,code,type,document_type,document_type_name,status,payment_status,created_at,updated_at,archived,variant_id,variant_name,template_id,template_name';
export async function listAdminDocuments(db: Client, params: Params) {
  const page = Math.max(1, Math.trunc(Number(params.page) || 1));
  const pageSize = 20;
  let query = db.from('documents').select(fields, { count: 'exact' }).is('deleted_at', null);
  if (params.userId) query = query.eq('user_id', id(params.userId));
  if (String(params.search || '').length > 200) throw new AdminDocumentError('Use uma busca com até 200 caracteres');
  const search = normalizeDocumentQuery(params.search);
  if (search) query = query.ilike('search_text', `%${search}%`);
  const { data, count, error } = await query.order('updated_at', { ascending: false }).order('id').range((page - 1) * pageSize, page * pageSize - 1);
  if (error) throw error;
  const ownerIds = [...new Set((data || []).map((doc: { user_id: string }) => doc.user_id).filter(Boolean))];
  const names = new Map<string, string>();
  if (ownerIds.length) {
    const { data: profiles, error: profileError } = await db.from('profiles').select('id,nome,sobrenome').in('id', ownerIds);
    if (profileError) throw profileError;
    for (const profile of profiles || []) names.set(profile.id, [profile.nome, profile.sobrenome].filter(Boolean).join(' '));
  }
  return { documents: (data || []).map((doc: { user_id: string }) => ({ ...doc, owner_name: names.get(doc.user_id) || 'Cliente' })), total: count || 0, page, pageSize };
}
export async function getAdminDocument(db: Client, params: Params) {
  const documentId = id(params.documentId);
  const { data, error } = await db.from('documents').select('*').eq('id', documentId).is('deleted_at', null).single();
  if (error?.code === 'PGRST116' || (!error && !data)) throw new AdminDocumentError('Documento não encontrado', 404);
  if (error) throw error;
  const { search_text: _searchText, ...document } = data;
  return document;
}
export async function saveAdminDocument(db: Client, params: Params, actorId: string) {
  const documentId = id(params.documentId);
  const payload = params.payload as Params;
  const reason = String(params.reason || '').trim();
  if (!payload || typeof payload !== 'object' || Array.isArray(payload) || Object.keys(payload).some(k => !['title', 'data'].includes(k)) ||
    typeof payload.title !== 'string' || !payload.title.trim() || !payload.data || typeof payload.data !== 'object' || Array.isArray(payload.data) ||
    reason.length < 3 || typeof params.expectedUpdatedAt !== 'string' || !Number.isFinite(Date.parse(params.expectedUpdatedAt))) {
    throw new AdminDocumentError('Informe título, dados, motivo e a versão do documento');
  }
  const { data, error } = await db.rpc('kriou_admin_save_document', {
    p_document_id: documentId, p_actor_id: actorId, p_expected_updated_at: params.expectedUpdatedAt,
    p_payload: payload, p_reason: reason,
  });
  if (error?.code === 'P0001' && error.message?.includes('Este documento foi alterado.')) throw new AdminDocumentError('Outra alteração foi salva. Reabra o documento antes de continuar.', 409);
  if (error?.code === 'P0001') throw new AdminDocumentError('A alteração foi bloqueada pelas regras de edição deste documento pago. Preserve os dados principais ou crie um novo documento.', 422);
  if (error?.code === '22023' && error.message?.includes('Documento assinado')) throw new AdminDocumentError('Documento assinado está protegido contra edição. Crie um novo documento para registrar uma correção.', 422);
  if (error) throw error;
  return data;
}
export async function listAdminDocumentVersions(db: Client, params: Params) {
  const documentId = id(params.documentId);
  let query = db.from('document_versions').select('id,document_id,actor_id,actor_name,actor_kind,revision,reason,created_at').eq('document_id', documentId);
  if (params.beforeId) query = query.lt('id', versionId(params.beforeId));
  const { data, error } = await query.order('id', { ascending: false }).limit(20);
  if (error) throw error;
  return data || [];
}

function versionId(value: unknown) {
  if (!/^[1-9]\d*$/.test(String(value))) throw new AdminDocumentError('Versão inválida');
  return String(value);
}
export async function getAdminDocumentVersion(db: Client, params: Params) {
  const documentId = id(params.documentId);
  const historicalId = versionId(params.versionId);
  const { data, error } = await db.from('document_versions').select('id,document_id,revision,actor_name,actor_kind,reason,created_at,snapshot')
    .eq('document_id', documentId).eq('id', historicalId).single();
  if (error?.code === 'PGRST116' || (!error && !data)) throw new AdminDocumentError('Versão não encontrada neste documento', 404);
  if (error) throw error;
  return data;
}
export async function restoreAdminDocumentVersion(db: Client, params: Params, actorId: string) {
  const documentId = id(params.documentId);
  const historicalId = versionId(params.versionId);
  const reason = String(params.reason || '').trim();
  if (reason.length < 3 || typeof params.expectedUpdatedAt !== 'string' || !Number.isFinite(Date.parse(params.expectedUpdatedAt))) throw new AdminDocumentError('Informe motivo e versão atual do documento');
  const { data, error } = await db.rpc('kriou_restore_document_version', { p_document_id: documentId, p_version_id: historicalId, p_actor_id: actorId, p_expected_updated_at: params.expectedUpdatedAt, p_reason: reason });
  if (error?.code === 'P0001' && error.message?.includes('Documento alterado desde a abertura')) throw new AdminDocumentError('O documento mudou. Reabra antes de restaurar.', 409);
  if (error?.code === 'P0002') throw new AdminDocumentError('Versão ou documento não encontrado', 404);
  if (error?.code === 'P0001') throw new AdminDocumentError('A restauração foi bloqueada pelas regras de edição do documento pago.', 422);
  if (error?.code === '22023') throw new AdminDocumentError('A restauração não é permitida para este documento.', 422);
  if (error) throw error;
  return data;
}
