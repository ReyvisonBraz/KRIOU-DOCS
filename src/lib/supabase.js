/**
 * ============================================
 * KRIOU DOCS - Supabase Client
 * ============================================
 * Cliente singleton do Supabase.
 * Importe { supabase } ou { isSupabaseConfigured } onde precisar.
 *
 * SEGURANCA:
 * - Usa a chave "anon" (publica) — segura para expor no client-side.
 * - A chave "service_role" NUNCA deve ser usada no frontend.
 * - RLS (Row Level Security) e a unica barreira entre usuarios.
 *
 * CONTRATO DE AMBIENTE:
 * - Local pode ficar offline somente com VITE_ALLOW_OFFLINE=true.
 * - Preview usa Supabase de homologacao e nunca o project-ref de producao.
 * - Producao exige o project-ref de producao.
 * - A validacao roda no build e novamente ao iniciar o cliente.
 *
 * LOGS: Prefixo [supabase] para facilitar filtragem.
 *
 * ERRO CRITICO: Em producao, a ausencia de credenciais joga excecao
 * com prefixo [supabase] — a aplicacao nao deve iniciar sem banco.
 * ============================================
 */

import { matchesDocumentSearch } from "../domain/documents/dashboard";
import { createClient } from "@supabase/supabase-js";
import { resolveClientEnvironment } from "../config/environment";

const environment = resolveClientEnvironment(import.meta.env);

if (!environment.supabaseConfigured) {
  console.warn(
    "[supabase] Modo offline local habilitado; autenticacao e persistencia remota estao indisponiveis.",
  );
}

const effectiveUrl = environment.supabaseUrl || "https://placeholder.supabase.co";
const effectiveKey = environment.supabaseKey || "placeholder-key";

const OFFLINE_SESSION_KEY = "kriou_offline_session";
const OFFLINE_TABLE_PREFIX = "kriou_offline_table_";

function getOfflineStorage() {
  if (typeof window !== "undefined" && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

function readOfflineTable(table) {
  const storage = getOfflineStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(`${OFFLINE_TABLE_PREFIX}${table}`);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeOfflineTable(table, rows) {
  const storage = getOfflineStorage();
  if (!storage) return;
  try {
    storage.setItem(`${OFFLINE_TABLE_PREFIX}${table}`, JSON.stringify(rows));
  } catch {
    // ignore quota errors in offline mode
  }
}

function captureOfflineDocumentVersion(doc, actorId, reason, kind = 'owner') {
  const versions = readOfflineTable('document_versions');
  const actor = readOfflineTable('profiles').find(profile => profile.id === actorId);
  versions.push({ id: `${Date.now()}${String(versions.length).padStart(4, '0')}`, document_id: doc.id, owner_id: doc.user_id,
    actor_id: actorId, actor_name: [actor?.nome, actor?.sobrenome].filter(Boolean).join(' ') || 'Usuário', actor_kind: kind,
    revision: doc.revision || 1, snapshot: doc, reason, created_at: new Date().toISOString() });
  writeOfflineTable('document_versions', versions);
}
function offlineDocumentAction(body, actorId) {
  const documents = readOfflineTable('documents');
  const doc = documents.find(item => item.id === body.documentId && !item.deleted_at);
  if (!doc) return { data: { error: 'Documento não encontrado' }, error: null };
  const versions = readOfflineTable('document_versions').filter(version => version.document_id === doc.id);
  if (body.action === 'document-versions') return { data: versions.reverse().filter(version => !body.beforeId || BigInt(version.id) < BigInt(body.beforeId)).slice(0,20).map(version => Object.fromEntries(Object.entries(version).filter(([key]) => key !== 'snapshot'))), error: null };
  if (body.action === 'document') return { data: doc, error: null };
  const version = versions.find(item => String(item.id) === String(body.versionId));
  if (body.action === 'document-version') return version ? { data: version, error: null } : { data: { error: 'Versão não encontrada neste documento' }, error: null };
  if (doc.updated_at !== body.expectedUpdatedAt) return { data: { error: 'Outra alteração foi salva. Reabra o documento antes de continuar.' }, error: null };
  if (String(body.reason || '').trim().length < 3) return { data: { error: 'Informe o motivo da alteração' }, error: null };
  let payload = body.payload;
  if (body.action === 'restore-document-version') {
    if (!version) return { data: { error: 'Versão não encontrada neste documento' }, error: null };
    payload = { title: version.snapshot.title, data: version.snapshot[doc.type === 'resume' ? 'form_data' : 'legal_data'] || {} };
  }
  if (!payload || Object.keys(payload).some(key => !['title','data'].includes(key)) || !payload.title?.trim() || !payload.data || typeof payload.data !== 'object' || Array.isArray(payload.data)) return { data: { error: 'Informe título e dados válidos' }, error: null };
  captureOfflineDocumentVersion(doc, actorId, body.action === 'restore-document-version' ? `Restauração da versão ${body.versionId}: ${body.reason.trim()}` : body.reason.trim(), actorId === doc.user_id ? 'owner' : 'admin');
  const saved = { ...doc, title: payload.title.trim(), [doc.type === 'resume' ? 'form_data' : 'legal_data']: payload.data, revision: (doc.revision || 1) + 1, updated_at: new Date().toISOString() };
  writeOfflineTable('documents', documents.map(item => item.id === doc.id ? saved : item));
  return { data: saved, error: null };
}

function createOfflineSession() {
  return {
    access_token: "offline-local-access-token",
    refresh_token: "offline-local-refresh-token",
    expires_in: 3600 * 24 * 30,
    token_type: "bearer",
    user: {
      id: "local-dev-user",
      email: "dev@krioudocs.local",
      user_metadata: {
        full_name: "Reyvison Braz",
        name: "Reyvison Braz",
        email: "dev@krioudocs.local",
      },
      raw_user_meta_data: {
        full_name: "Reyvison Braz",
        name: "Reyvison Braz",
        email: "dev@krioudocs.local",
      },
    },
  };
}

function ensureOfflineDefaultProfile(user) {
  const profiles = readOfflineTable("profiles");
  const existingIdx = profiles.findIndex((p) => p.id === user.id);
  if (existingIdx === -1) {
    profiles.push({
      id: user.id,
      nome: "Reyvison",
      sobrenome: "Braz",
      cpf: "",
      email: user.email,
      avatar_url: null,
      google_id: "offline-google-id",
      role: "admin",
      onboarding_done: true,
      created_at: new Date().toISOString(),
    });
    writeOfflineTable("profiles", profiles);
  } else if (profiles[existingIdx].role !== "admin") {
    profiles[existingIdx].role = "admin";
    writeOfflineTable("profiles", profiles);
  }
}

function createOfflineSupabaseClient() {
  const listeners = new Set();

  const loadSession = () => {
    const storage = getOfflineStorage();
    if (!storage) return null;
    try {
      const raw = storage.getItem(OFFLINE_SESSION_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore parse error
    }
    return null;
  };

  const saveSession = (session) => {
    const storage = getOfflineStorage();
    if (!storage) return;
    if (session) {
      storage.setItem(OFFLINE_SESSION_KEY, JSON.stringify(session));
    } else {
      storage.removeItem(OFFLINE_SESSION_KEY);
    }
  };

  const notify = (event, session) => {
    for (const cb of listeners) {
      try {
        cb(event, session);
      } catch (err) {
        console.error("[supabase:offline] listener error:", err);
      }
    }
  };

  const createQueryBuilder = (table) => {
    let operation = "select";
    let payload = null;
    let upsertOptions = {};
    const filters = [];
    let orderSpec = null;
    let expectSingle = null;
    let rangeSpec = null;
    let limitSpec = null;

    const execute = () => {
      let rows = readOfflineTable(table);

      const matchesFilters = (row) =>
        filters.every((f) => {
          if (f.type === "eq") return row?.[f.column] === f.value;
          if (f.type === "is") return row?.[f.column] == null && f.value == null;
          if (f.type === "in") return Array.isArray(f.values) && f.values.includes(row?.[f.column]);
          return true;
        });

      if (operation === "insert") {
        const items = Array.isArray(payload) ? payload : [payload];
        const now = new Date().toISOString();
        const inserted = items.map((item, idx) => ({
          id: item.id || `local-${Date.now()}-${idx}`,
          updated_at: item.updated_at || now,
          revision: table === "documents" ? 1 : undefined,
          archived: false,
          created_at: item.created_at || now,
          payment_status: item.payment_status || "approved",
          ...item,
        }));
        if (table === 'documents') for (const item of inserted) {
          const key = 'kriou_offline_document_sequence'; const next = Number(getOfflineStorage()?.getItem(key) || 0) + 1;
          getOfflineStorage()?.setItem(key, String(next)); item.code = `KRD-${item.type === 'resume' ? 'CV' : 'DC'}-${String(next).padStart(9,'0')}`;
        }
        rows = [...rows, ...inserted];
        writeOfflineTable(table, rows);
        const resultData = expectSingle ? inserted[0] || null : inserted;
        return { data: resultData, error: null };
      }

      if (operation === "upsert") {
        const items = Array.isArray(payload) ? payload : [payload];
        const conflictCols = (upsertOptions?.onConflict || "id")
          .split(",")
          .map((c) => c.trim())
          .filter(Boolean);
        const now = new Date().toISOString();
        const upserted = [];

        for (const item of items) {
          const existingIdx = rows.findIndex((r) =>
            conflictCols.every((col) => r?.[col] !== undefined && r?.[col] === item?.[col]),
          );
          if (existingIdx >= 0) {
            const updated = { ...rows[existingIdx], ...item, updated_at: now };
            rows[existingIdx] = updated;
            upserted.push(updated);
          } else {
            const created = {
              id: item.id || `local-${Date.now()}`,
              created_at: item.created_at || now,
              ...item,
            };
            rows.push(created);
            upserted.push(created);
          }
        }
        writeOfflineTable(table, rows);
        const resultData = expectSingle ? upserted[0] || null : upserted;
        return { data: resultData, error: null };
      }

      if (operation === "update") {
        const updatedRows = [];
        rows = rows.map((row) => {
          if (matchesFilters(row)) {
            const updated = { ...row, ...payload, updated_at: new Date().toISOString() };
            if (table === 'documents' && ['title','form_data','legal_data','template','variant_id','archived','deleted_at'].some(key => JSON.stringify(row[key]) !== JSON.stringify(updated[key]))) {
              captureOfflineDocumentVersion(row, loadSession()?.user?.id, 'Edição pelo titular'); updated.revision = (row.revision || 1) + 1;
            }
            updatedRows.push(updated);
            return updated;
          }
          return row;
        });
        writeOfflineTable(table, rows);
        const resultData = expectSingle ? updatedRows[0] || null : updatedRows;
        return { data: resultData, error: null };
      }

      if (operation === "delete") {
        const remaining = rows.filter((row) => !matchesFilters(row));
        writeOfflineTable(table, remaining);
        return { data: null, error: null };
      }

      let matched = rows.filter(matchesFilters);
      if (orderSpec) {
        const { column, ascending } = orderSpec;
        matched = [...matched].sort((a, b) => {
          const va = a?.[column] ?? "";
          const vb = b?.[column] ?? "";
          if (va < vb) return ascending ? -1 : 1;
          if (va > vb) return ascending ? 1 : -1;
          return 0;
        });
      }

      if (rangeSpec) matched = matched.slice(rangeSpec[0], rangeSpec[1] + 1);
      if (limitSpec != null) matched = matched.slice(0, limitSpec);
      if (expectSingle === "single") {
        if (matched.length === 0) {
          return { data: null, error: { code: "PGRST116", message: "No rows found" } };
        }
        return { data: matched[0], error: null };
      }

      if (expectSingle === "maybeSingle") {
        return { data: matched[0] || null, error: null };
      }

      return { data: matched, error: null };
    };

    const builder = {
      select() {
        return builder;
      },
      insert(values) {
        operation = "insert";
        payload = values;
        return builder;
      },
      update(values) {
        operation = "update";
        payload = values;
        return builder;
      },
      upsert(values, options = {}) {
        operation = "upsert";
        payload = values;
        upsertOptions = options;
        return builder;
      },
      delete() {
        operation = "delete";
        return builder;
      },
      eq(column, value) {
        filters.push({ type: "eq", column, value });
        return builder;
      },
      is(column, value) { filters.push({type: "is", column, value}); return builder; },
      range(from, to) { rangeSpec = [from, to]; return builder; },
      limit(value) { limitSpec = value; return builder; },
      in(column, values) {
        filters.push({ type: "in", column, values });
        return builder;
      },
      order(column, { ascending = true } = {}) {
        orderSpec = { column, ascending };
        return builder;
      },
      single() {
        expectSingle = "single";
        return Promise.resolve(execute());
      },
      maybeSingle() {
        expectSingle = "maybeSingle";
        return Promise.resolve(execute());
      },
      then(resolve, reject) {
        return Promise.resolve(execute()).then(resolve, reject);
      },
    };

    return builder;
  };

  return {
    async rpc(name, args) {
      if (!['kriou_save_template_draft','kriou_publish_template'].includes(name)) return { data: null, error: {message:'Operação indisponível no ambiente local'} };
      const actorId=loadSession()?.user?.id;
      if(!readOfflineTable('profiles').some(profile=>profile.id===actorId&&profile.role==='admin'))return {data:null,error:{code:'42501',message:'Acesso administrativo obrigatório'}};
      const drafts=readOfflineTable('template_drafts'),current=drafts.find(draft=>draft.id===args.p_id);
      if(name==='kriou_save_template_draft'){
        if((current?.revision||0)!==args.p_expected_revision)return {data:null,error:{code:'40001',message:'O rascunho mudou'}};
        const saved={id:args.p_id,definition:args.p_definition,revision:(current?.revision||0)+1,updated_at:new Date().toISOString(),updated_by:actorId};
        writeOfflineTable('template_drafts',[...drafts.filter(draft=>draft.id!==saved.id),saved]);return {data:saved,error:null};
      }
      if(!current||current.revision!==args.p_expected_revision)return {data:null,error:{code:'40001',message:'O rascunho mudou'}};
      const published={id:current.id,definition:current.definition,revision:current.revision,published_at:new Date().toISOString(),published_by:actorId};
      writeOfflineTable('template_publications',[...readOfflineTable('template_publications').filter(row=>row.id!==published.id),published]);
      writeOfflineTable('template_publication_versions',[...readOfflineTable('template_publication_versions').filter(row=>!(row.template_id===published.id&&row.revision===published.revision)),{...published,template_id:published.id}]);
      return {data:published,error:null};
    },
    auth: {
      async getSession() {
        const session = loadSession();
        if (session?.user) {
          ensureOfflineDefaultProfile(session.user);
        }
        return { data: { session }, error: null };
      },
      async getUser() {
        const session = loadSession();
        return { data: { user: session?.user ?? null }, error: null };
      },
      onAuthStateChange(callback) {
        listeners.add(callback);
        return {
          data: {
            subscription: {
              unsubscribe() {
                listeners.delete(callback);
              },
            },
          },
        };
      },
      async signInWithOAuth() {
        const session = createOfflineSession();
        saveSession(session);
        ensureOfflineDefaultProfile(session.user);
        notify("SIGNED_IN", session);
        return { data: { provider: "google", url: null }, error: null };
      },
      async signOut() {
        saveSession(null);
        notify("SIGNED_OUT", null);
        return { error: null };
      },
    },
    from(table) {
      return createQueryBuilder(table);
    },
    functions: {
      async invoke(functionName, { body } = {}) {
        if (functionName === 'document-assistant') return {data:{error:'A assistência de IA ainda não foi configurada pelo administrador.'},error:null};
        if (functionName === "authorize-download") {
          return {
            data: { authorized: true, documentId: body?.documentId },
            error: null,
          };
        }
        if (functionName === "create-preference") {
          return {
            data: {
              preferenceId: `offline-pref-${Date.now()}`,
              initPoint: typeof window !== "undefined" ? window.location.href : "",
            },
            error: null,
          };
        }
        if (functionName === "verify-payment") {
          return {
            data: {
              status: "approved",
              approved: true,
              documentId: body?.documentId || null,
            },
            error: null,
          };
        }
        if (functionName === "send-email") {
          return { data: { sent: true }, error: null };
        }
        if (functionName === 'document-history') {
          const actorId = loadSession()?.user?.id;
          const doc = readOfflineTable('documents').find(item => item.id === body?.documentId && item.user_id === actorId && !item.deleted_at);
          if (!doc) return { data: { error: 'Documento não encontrado' }, error: null };
          const actions = { versions: 'document-versions', version: 'document-version', restore: 'restore-document-version' };
          if (!actions[body.action]) return { data: { error: 'Ação inválida' }, error: null };
          return offlineDocumentAction({...body, action: actions[body.action]}, actorId);
        }
        if (functionName === "admin") {
          const profiles = readOfflineTable("profiles");
          const documents = readOfflineTable("documents");
          const drafts = readOfflineTable("document_drafts");
          const action = body?.action;

          if (["documents", "document", "save-document", "document-versions", "document-version", "restore-document-version"].includes(action)) {
            const session = loadSession();
            const actorId = session?.user?.id;
            if (!profiles.some(profile => profile.id === actorId && profile.role === "admin")) {
              return { data: { error: "Acesso restrito a administradores" }, error: null };
            }
            if (action === "documents") {
              const page = Math.max(1, Math.trunc(Number(body.page) || 1));
              const list = documents.filter(doc => !doc.deleted_at && (!body.userId || doc.user_id === body.userId))
                .filter(doc => matchesDocumentSearch({ ...doc, legalData: doc.legal_data, formData: doc.form_data }, body.search || ""))
                .sort((a, b) => String(b.updated_at || b.created_at || "").localeCompare(String(a.updated_at || a.created_at || "")));
              return { data: { documents: list.slice((page - 1) * 20, page * 20).map(doc => { const owner = profiles.find(profile => profile.id === doc.user_id); return { ...doc, owner_name: [owner?.nome, owner?.sobrenome].filter(Boolean).join(" ") || "Cliente" }; }), total: list.length, page, pageSize: 20 }, error: null };
            }
            return offlineDocumentAction(body, actorId);
          }

          if (action === "stats") {
            const byType = {};
            for (const doc of documents) {
              const key = doc.document_type || doc.type || "outros";
              byType[key] = (byType[key] || 0) + 1;
            }
            return {
              data: {
                totalUsers: Math.max(profiles.length, 1),
                totalDocuments: documents.length,
                totalDrafts: drafts.length,
                documentsByType: byType,
              },
              error: null,
            };
          }

          if (action === "users") {
            const q = String(body?.search || "").toLowerCase().trim();
            const list = profiles
              .map((p) => ({
                ...p,
                docCount: documents.filter((d) => d.user_id === p.id).length,
              }))
              .filter((p) => {
                if (!q) return true;
                const full = `${p.nome || ""} ${p.sobrenome || ""} ${p.email || ""} ${p.cpf || ""}`.toLowerCase();
                return full.includes(q);
              });
            return {
              data: {
                users: list,
                total: list.length,
                page: body?.page || 1,
                pageSize: body?.pageSize || 20,
              },
              error: null,
            };
          }

          if (action === "user-docs") {
            const docs = documents.filter((d) => !body?.userId || d.user_id === body.userId);
            return { data: { documents: docs }, error: null };
          }
        }
        return { data: { ok: true }, error: null };
      },
    },
  };
}

export const supabase = environment.supabaseConfigured
  ? createClient(effectiveUrl, effectiveKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    })
  : createOfflineSupabaseClient();

/**
 * Indica se o Supabase esta configurado com credenciais reais.
 * Use isso para condicionar funcionalidades que precisam de auth.
 *
 * Exemplo:
 *   import { isSupabaseConfigured } from "../lib/supabase";
 *   if (isSupabaseConfigured) { /* ... *\/ }
 */
export const isSupabaseConfigured = environment.supabaseConfigured;
