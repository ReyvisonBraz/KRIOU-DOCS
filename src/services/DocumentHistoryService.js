import { supabase } from '../lib/supabase';
async function invoke(action, documentId, options = {}) {
  const { data, error } = await supabase.functions.invoke('document-history', { body: { action, documentId, ...options } });
  if (error) { let details; try { details = await error.context?.json(); } catch { /* Erro sem corpo JSON. */ } throw new Error(details?.error || error.message); }
  if (data?.error) throw new Error(data.error);
  return data;
}
export const DocumentHistoryService = {
  getDocumentVersions: (documentId, beforeId = null) => invoke('versions', documentId, { beforeId }),
  getDocumentVersion: (documentId, versionId) => invoke('version', documentId, { versionId }),
  restoreDocumentVersion: (documentId, versionId, expectedUpdatedAt, reason) => invoke('restore', documentId, { versionId, expectedUpdatedAt, reason }),
};
