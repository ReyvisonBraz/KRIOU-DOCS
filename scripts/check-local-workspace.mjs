import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';

function readLocalStatus() {
  const output = execFileSync('./node_modules/.bin/supabase', ['status', '--output', 'env'], {
    encoding: 'utf8',
    env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: 'true' },
  });
  const values = Object.fromEntries(output.split(/\r?\n/).filter(line => /^[A-Z0-9_]+=/.test(line)).map(line => {
    const split = line.indexOf('=');
    return [line.slice(0, split), line.slice(split + 1).replace(/^['"]|['"]$/g, '')];
  }));
  let anonymousClaims;
  let serviceClaims;
  try { anonymousClaims = JSON.parse(Buffer.from(values.ANON_KEY.split('.')[1], 'base64url').toString()); } catch { /* validated below */ }
  try { serviceClaims = JSON.parse(Buffer.from(values.SERVICE_ROLE_KEY.split('.')[1], 'base64url').toString()); } catch { /* validated below */ }
  if (new URL(values.API_URL).host !== '127.0.0.1:54321' || anonymousClaims?.iss !== 'supabase-demo' || anonymousClaims?.role !== 'anon' || serviceClaims?.iss !== 'supabase-demo' || serviceClaims?.role !== 'service_role') {
    throw new Error('O teste exige as chaves anon e service_role do Supabase local.');
  }
  return { url: values.API_URL, anonKey: values.ANON_KEY, serviceRoleKey: values.SERVICE_ROLE_KEY };
}

const local = readLocalStatus();
const service = createClient(local.url, local.serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
const suffix = randomUUID().slice(0, 12);
const password = `${randomBytes(24).toString('base64url')}aA1!`;
const users = [];
const sessions = new Map();
let stage = 'preparação';
const cleanupOnly = process.argv.includes('--cleanup');

async function cleanupSyntheticUsers() {
  const matches = [];
  for (let page = 1; page <= 10; page++) {
    const { data, error } = await service.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    for (const user of data.users) {
      if (/^kriou-(admin|titular-a|titular-b)-[a-f0-9-]{12}@example\.test$/.test(user.email || '')) matches.push(user.id);
    }
    if (data.users.length < 1000) break;
  }
  const errors = [];
  for (const id of [...new Set(matches)]) {
    const { error } = await service.auth.admin.deleteUser(id);
    if (error) errors.push(error.code || 'erro');
  }
  if (errors.length) throw new Error(`${errors.length} usuário(s) sintético(s) não foram removidos.`);
  return new Set(matches).size;
}

async function makeUser(label, role = 'user') {
  const email = `kriou-${label}-${suffix}@example.test`;
  const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) throw error || new Error('Usuário local sintético não foi criado.');
  users.push(data.user.id);
  const { error: profileError } = await service.from('profiles').upsert({
    id: data.user.id, nome: 'Pessoa', sobrenome: `Teste ${label.toUpperCase()}`, role,
  }, { onConflict: 'id' });
  if (profileError) throw profileError;

  const client = createClient(local.url, local.anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw signInError;
  sessions.set(label, client);
  return { id: data.user.id, client };
}

async function invoke(client, name, body) {
  const { data, error } = await client.functions.invoke(name, { body, signal: AbortSignal.timeout(10000) });
  if (!error) return { status: 200, data };
  let errorBody = null;
  try { errorBody = await error.context?.json(); } catch { /* body is optional */ }
  return { status: error.context?.status || 0, data: errorBody, code: error.name };
}
function expectStatus(result, status, label) {
  assert.equal(result.status, status, `${label}: HTTP ${result.status}; ${result.data?.error || result.code || 'resposta inesperada'}`);
}

try {
  if (cleanupOnly) {
    const count = await cleanupSyntheticUsers();
    console.log(`PASS: limpeza local removeu ${count} conta(s) sintética(s) correspondentes ao padrão do verificador.`);
    process.exitCode = 0;
  } else {
  stage = 'criação de titulares sintéticos';
  const admin = await makeUser('admin', 'admin');
  const ownerA = await makeUser('titular-a');
  const ownerB = await makeUser('titular-b');
  console.log('PASS: Auth local criou admin e dois titulares sintéticos; perfil admin apenas no banco local.');

  stage = 'isolamento por titular';
  const { data: documentA, error: insertError } = await ownerA.client.from('documents').insert({
    user_id: ownerA.id, type: 'legal', document_type: 'local-qa', document_type_name: 'Documento sintético',
    title: `Contrato fictício ${suffix}`, status: 'finalizado', payment_status: 'pending', variant_id: 'padrao',
    legal_data: { vendedor_nome: `Pessoa QA ${suffix}`, vendedor_cpf: '00000000000', observacao: 'Dado sintético local' },
  }).select('id,title,code,updated_at,revision').single();
  if (insertError || !documentA) throw insertError || new Error('Documento sintético não foi criado.');
  const { data: crossTenantRows, error: isolationError } = await ownerB.client.from('documents').select('id').eq('id', documentA.id);
  if (isolationError) throw isolationError;
  assert.equal(crossTenantRows.length, 0);
  console.log('PASS: titular B não lê o documento do titular A pelas políticas RLS.');

  stage = 'autorização da Edge Function admin';
  const denied = await invoke(ownerB.client, 'admin', { action: 'stats' });
  assert.equal(denied.status, 403);
  const byCode = await invoke(admin.client, 'admin', { action: 'documents', search: documentA.code });
  expectStatus(byCode, 200, 'Busca administrativa');
  assert.equal(byCode.data.total, 1);
  assert.equal(byCode.data.documents[0].id, documentA.id);
  const byName = await invoke(admin.client, 'admin', { action: 'documents', search: `Pessoa QA ${suffix}` });
  expectStatus(byName, 200, 'Busca pelo nome no documento');
  assert.equal(byName.data.documents[0].id, documentA.id);
  const byPersonalData = await invoke(admin.client, 'admin', { action: 'documents', search: '000.000.000-00' });
  expectStatus(byPersonalData, 200, 'Busca por CPF no documento');
  assert.equal(byPersonalData.data.documents[0].id, documentA.id);
  console.log('PASS: Edge Function admin recusa titular e busca o documento sintético por código, nome e CPF normalizado.');

  stage = 'edição e restauração do histórico';
  const detail = await invoke(admin.client, 'admin', { action: 'document', documentId: documentA.id });
  expectStatus(detail, 200, 'Detalhe administrativo');
  const savedResult = await invoke(admin.client, 'admin', {
    action: 'save-document', documentId: documentA.id, expectedUpdatedAt: documentA.updated_at,
    reason: 'Correção fictícia de teste local',
    payload: { title: 'Contrato sintético corrigido', data: { ...detail.data.legal_data, observacao: 'Versão corrigida' } },
  });
  expectStatus(savedResult, 200, 'Salvamento administrativo');
  assert.equal(savedResult.data.revision, 2, `revisão após salvar: ${savedResult.data.revision}`);
  console.log('PASS: salvamento administrativo criou revisão 2.');
  const conflict = await invoke(admin.client, 'admin', {
    action: 'save-document', documentId: documentA.id, expectedUpdatedAt: documentA.updated_at,
    reason: 'Tentativa concorrente fictícia', payload: { title: 'Não deve salvar', data: {} },
  });
  expectStatus(conflict, 409, 'Conflito otimista');
  console.log('PASS: edição concorrente retorna 409 sem sobrescrever a revisão mais recente.');
  const versionsResult = await invoke(admin.client, 'admin', { action: 'document-versions', documentId: documentA.id });
  expectStatus(versionsResult, 200, 'Lista de versões');
  assert.equal(versionsResult.data.length, 1, `versões após salvamento: ${versionsResult.data.length}`);
  const restoredResult = await invoke(admin.client, 'admin', {
    action: 'restore-document-version', documentId: documentA.id, versionId: versionsResult.data[0].id,
    expectedUpdatedAt: savedResult.data.updated_at, reason: 'Recuperação fictícia de teste local',
  });
  expectStatus(restoredResult, 200, 'Restauração administrativa');
  assert.equal(restoredResult.data.title, documentA.title, 'título retornou ao snapshot inicial');
  assert.equal(restoredResult.data.revision, 3, `revisão após restauração: ${restoredResult.data.revision}`);
  console.log('PASS: edição cria versão, conflito retorna 409 e restauração cria revisão sem apagar o histórico.');

  stage = 'histórico autenticado e isolamento do histórico';
  const ownerHistory = await invoke(ownerA.client, 'document-history', { action: 'versions', documentId: documentA.id });
  expectStatus(ownerHistory, 200, 'Histórico do titular');
  assert.equal(ownerHistory.data.length, 2);
  const deniedHistory = await invoke(ownerB.client, 'document-history', { action: 'versions', documentId: documentA.id });
  assert.equal(deniedHistory.status, 404);
  const afterOwnerUpdate = await ownerA.client.from('documents').update({ title: 'Alteração sintética do titular' }).eq('id', documentA.id);
  if (afterOwnerUpdate.error) throw afterOwnerUpdate.error;
  const ownerVersion = await invoke(ownerA.client, 'document-history', { action: 'versions', documentId: documentA.id });
  expectStatus(ownerVersion, 200, 'Histórico após alteração do titular');
  assert.equal(ownerVersion.data.length, 3);
  assert.equal(ownerVersion.data[0].actor_kind, 'owner');
  console.log('PASS: titular consulta o próprio histórico; terceiro recebe 404; alteração do titular registra autor.');
  }
} catch (error) {
  console.error(`FAIL (${stage}): ${error?.message || error?.code || error?.name || 'erro'}`);
  process.exitCode = 1;
} finally {
  const cleanupErrors = [];
  for (const client of sessions.values()) await client.auth.signOut().catch(() => {});
  for (const id of users) {
    const { error } = await service.auth.admin.deleteUser(id);
    if (error) cleanupErrors.push(error.code || 'erro');
  }
  if (cleanupErrors.length) {
    console.error(`CLEANUP FAIL: ${cleanupErrors.length} usuário(s) sintético(s) não foram removidos do Supabase local.`);
    process.exitCode = 1;
  } else if (users.length) {
    console.log(`PASS: limpeza local removeu ${users.length} usuário(s) sintético(s) e seus documentos/histórico.`);
  }
}
