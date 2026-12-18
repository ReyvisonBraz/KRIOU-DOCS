import { describe, expect, it, vi } from 'vitest';
import { listAdminDocuments, getAdminDocument, saveAdminDocument, listAdminDocumentVersions, normalizeDocumentQuery, getAdminDocumentVersion, restoreAdminDocumentVersion } from '../../supabase/functions/_shared/adminDocuments.ts';
const documentId = '11111111-1111-4111-8111-111111111111';
const ownerId = '22222222-2222-4222-8222-222222222222';
function database(result = { data: [], count: 0 }) {
  const chain = {};
  for (const name of ['select', 'is', 'eq', 'ilike', 'order', 'range', 'single', 'limit', 'in']) chain[name] = vi.fn(() => chain);
  chain.then = (resolve, reject) => Promise.resolve(result).then(resolve, reject);
  return { from: vi.fn(() => chain), rpc: vi.fn(), chain };
}
it('pesquisa normalizada por nome sem acento, CPF e código', () => {
  expect(normalizeDocumentQuery('João da Conceição')).toBe('joaodaconceicao');
  expect(normalizeDocumentQuery('123.456.789-00')).toBe('12345678900');
  expect(normalizeDocumentQuery('CB-017')).toBe('cb017');
});
it('filtra pelo proprietário, exclui lixeira e pagina sem carregar dados pessoais na lista', async () => {
  const db = database({ data: [{ id: documentId }], count: 21 });
  expect(await listAdminDocuments(db, { userId: ownerId, search: 'João', page: 2 })).toMatchObject({ total: 21, page: 2, pageSize: 20 });
  expect(db.chain.eq).toHaveBeenCalledWith('user_id', ownerId);
  expect(db.chain.is).toHaveBeenCalledWith('deleted_at', null);
  expect(db.chain.range).toHaveBeenCalledWith(20, 39);
  expect(db.chain.ilike).toHaveBeenCalledWith('search_text', '%joao%');
  expect(db.chain.select.mock.calls[0][0]).not.toMatch(/legal_data|form_data/);
});
it('rejeita identificadores inválidos antes de consultar dados', async () => {
  const db = database();
  await expect(getAdminDocument(db, { documentId: 'invalido' })).rejects.toMatchObject({ status: 400 });
  expect(db.from).not.toHaveBeenCalled();
});
it('não inclui o índice interno ao abrir o documento', async () => {
  const db = database({ data: { id: documentId, search_text: 'interno', legal_data: { nome: 'João' } } });
  expect(await getAdminDocument(db, { documentId })).toEqual({ id: documentId, legal_data: { nome: 'João' } });
});
it('retorna 404 se o documento não existir ou não estiver disponível', async () => {
  const db = database({ data: null, error: { code: 'PGRST116' } });
  await expect(getAdminDocument(db, { documentId })).rejects.toMatchObject({ status: 404 });
});
const validSave = { documentId, payload: { title: 'Contrato', data: { vendedor_nome: 'Ana' } }, reason: 'Correção de endereço', expectedUpdatedAt: '2026-10-27T10:00:00Z' };
it('envia o autor autenticado e a versão para a transação de salvamento', async () => {
  const db = database(); db.rpc.mockResolvedValue({ data: { id: documentId, user_id: ownerId } });
  expect(await saveAdminDocument(db, validSave, 'admin-real')).toEqual({ id: documentId, user_id: ownerId });
  expect(db.rpc).toHaveBeenCalledWith('kriou_admin_save_document', expect.objectContaining({ p_actor_id: 'admin-real', p_expected_updated_at: validSave.expectedUpdatedAt, p_document_id: documentId }));
});
it.each(['user_id', 'payment_status', 'code', 'status'])('rejeita tentativa de alterar %s no payload', async key => {
  const db = database();
  await expect(saveAdminDocument(db, { ...validSave, payload: { ...validSave.payload, [key]: 'intruso' } }, 'admin')).rejects.toMatchObject({ status: 400 });
  expect(db.rpc).not.toHaveBeenCalled();
});
it('exige motivo para toda alteração', async () => {
  const db = database();
  await expect(saveAdminDocument(db, { ...validSave, reason: '' }, 'admin')).rejects.toMatchObject({ status: 400 });
});
it('sinaliza conflito sem tentar salvar novamente por cima', async () => {
  const db = database(); db.rpc.mockResolvedValue({ error: { code: 'P0001', message: 'Este documento foi alterado. Reabra antes de salvar.' } });
  await expect(saveAdminDocument(db, validSave, 'admin')).rejects.toMatchObject({ status: 409 });
  expect(db.rpc).toHaveBeenCalledTimes(1);
});
it('preserva as restrições de edição de documentos pagos', async () => {
  const db = database(); db.rpc.mockResolvedValue({ error: { code: 'P0001' } });
  await expect(saveAdminDocument(db, validSave, 'admin')).rejects.toMatchObject({ status: 422 });
});
it('explica o bloqueio ao tentar editar documento assinado', async () => {
  const db = database(); db.rpc.mockResolvedValue({ error: { code: '22023', message: 'Documento assinado exige nova versão contratual' } });
  await expect(saveAdminDocument(db, validSave, 'admin')).rejects.toMatchObject({ status: 422, message: expect.stringContaining('Documento assinado') });
});
it('o histórico lista só metadados e fica limitado ao documento solicitado', async () => {
  const db = database(); await listAdminDocumentVersions(db, { documentId });
  expect(db.chain.eq).toHaveBeenCalledWith('document_id', documentId);
  expect(db.chain.select.mock.calls[0][0]).not.toContain('snapshot');
  expect(db.chain.limit).toHaveBeenCalledWith(20);
});
describe('falhas de banco', () => {
  it('propaga erro sem devolver uma lista vazia como sucesso', async () => {
    const db = database({ error: new Error('offline') });
    await expect(listAdminDocuments(db, {})).rejects.toThrow('offline');
  });
});

it('sempre vincula a versão ao documento solicitado', async () => {
  const db = database({ data: { id: '9', document_id: documentId, snapshot: { title: 'Anterior' } } });
  await getAdminDocumentVersion(db, { documentId, versionId: '9' });
  expect(db.chain.eq).toHaveBeenCalledWith('document_id', documentId);
  expect(db.chain.eq).toHaveBeenCalledWith('id', '9');
});
it('restauração usa o autor autenticado e detecta conflito', async () => {
  const db = database(); db.rpc.mockResolvedValue({ error: { code: 'P0001', message: 'Documento alterado desde a abertura' } });
  await expect(restoreAdminDocumentVersion(db, { documentId, versionId: '9', expectedUpdatedAt: validSave.expectedUpdatedAt, reason: 'Recuperar texto' }, 'admin-real')).rejects.toMatchObject({ status: 409 });
  expect(db.rpc).toHaveBeenCalledWith('kriou_restore_document_version', expect.objectContaining({ p_document_id: documentId, p_version_id: '9', p_actor_id: 'admin-real' }));
});
