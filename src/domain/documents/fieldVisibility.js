/**
 * Avalia regras declarativas `showIf` de campos de documentos jurídicos.
 * @param {Object} fieldDef
 * @param {Object} formData
 * @returns {boolean}
 */
export function isFieldVisible(fieldDef, formData = {}) {
  const rule = fieldDef?.showIf;
  if (!rule) return true;

  if (typeof rule === "function") {
    return Boolean(rule(formData || {}));
  }

  if (typeof rule !== "object" || !rule.field) return true;
  const raw = formData?.[rule.field];
  const current = String(raw ?? "").trim();

  if (rule.truthy === true) return current.length > 0;
  if (rule.truthy === false) return current.length === 0;
  if (rule.equals !== undefined && current !== String(rule.equals)) return false;
  if (rule.notEquals !== undefined && current === String(rule.notEquals)) return false;
  if (Array.isArray(rule.in) && !rule.in.map(String).includes(current)) return false;
  if (Array.isArray(rule.notIn) && rule.notIn.map(String).includes(current)) return false;

  return true;
}
