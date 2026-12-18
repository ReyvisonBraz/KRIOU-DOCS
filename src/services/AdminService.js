/**
 * ============================================
 * KRIOU DOCS - AdminService
 * ============================================
 * Painel administrativo. Todas as ações passam pela Edge Function `admin`,
 * que confere o papel de administrador no servidor a cada chamada.
 */

import { supabase } from "../lib/supabase";

async function invoke(action, params = {}) {
  const { data, error } = await supabase.functions.invoke("admin", {
    body: { action, ...params },
  });

  if (error) {
    let details;
    try { details = await error.context?.json(); } catch { /* Usa o erro de transporte. */ }
    throw new Error(details?.error || error.message || `Falha ao executar admin/${action}`);
  }
  if (data?.error) throw new Error(data.error);

  return data;
}

export const AdminService = {
  getDocuments({ page = 1, search = "", userId = null } = {}) {
    return invoke("documents", { page, search, userId });
  },
  getDocument(documentId) { return invoke("document", { documentId }); },
  saveDocument(documentId, payload, expectedUpdatedAt, reason) {
    return invoke("save-document", { documentId, payload, expectedUpdatedAt, reason });
  },
  getDocumentVersion(documentId, versionId) { return invoke("document-version", { documentId, versionId }); },
  restoreDocumentVersion(documentId, versionId, expectedUpdatedAt, reason) { return invoke("restore-document-version", { documentId, versionId, expectedUpdatedAt, reason }); },
  getDocumentVersions(documentId, beforeId = null) { return invoke("document-versions", { documentId, beforeId }); },
  getStats() {
    return invoke("stats");
  },

  /** Retorna { users, total, page, pageSize }. */
  getUsers({ page = 1, pageSize = 20, search = "" } = {}) {
    return invoke("users", { page, pageSize, search });
  },

  getUserDocs(userId) {
    if (!userId) throw new Error("userId é obrigatório");
    return invoke("user-docs", { userId });
  },
};

export default AdminService;
