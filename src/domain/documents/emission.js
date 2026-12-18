import { getDocumentById, getDocumentBody } from '../../data/legalDocuments';
import { reviewDocument } from './review';
export function assertDocumentReadyForEmission(options) {
  if (options.type !== 'GENERATE_LEGAL' || !options.documentCode) return;
  const data = options.formData || {};
  const template = data._templateSnapshot || (options.docType?.documentBody ? options.docType : getDocumentById(options.docType?.id));
  const variantId = options.variantId || template?.defaultVariant;
  const disabledFields = data._disabledFields || options.disabledFields || {};
  const blocks = data._customCanvasBlocks || getDocumentBody(template?.id,variantId,data,disabledFields,template) || [];
  const errors = reviewDocument({data,template,variantId,blocks,disabledFields}).filter(issue=>issue.severity==='error');
  if(errors.length)throw new Error(`Revise antes de emitir: ${errors.slice(0,3).map(issue=>issue.message).join(' ')}`);
}
