import { createPaidIdentitySnapshot, evaluatePaidDocumentEdit, PAID_DOCUMENT_DECISION } from '../paidDocuments';
export async function prepareDocumentEdit(existing, data, { legal = false, documentType = null } = {}, confirm = message => window.confirm(message)) {
  const nextIdentity = createPaidIdentitySnapshot({ type: legal ? 'legal' : 'resume', documentType, legalData: legal ? data : null, formData: legal ? null : data });
  const decision = evaluatePaidDocumentEdit({ existingDocument: existing, nextIdentity });
  if (decision.decision === PAID_DOCUMENT_DECISION.REQUIRE_NEW_DOCUMENT) throw new Error(decision.message || 'Esta alteração exige um novo documento.');
  if (decision.decision !== PAID_DOCUMENT_DECISION.REQUIRE_CONFIRMATION) return {};
  if (!await confirm(decision.message || 'Usar a correção gratuita dos dados principais?')) return null;
  return { paidIdentitySnapshot: nextIdentity, sensitiveEditUsed: true, sensitiveEditUsedAt: new Date().toISOString(), sensitiveEditSummary: { score: decision.identityCheck.score, fields: decision.identityCheck.changes.map(change => change.label) } };
}
