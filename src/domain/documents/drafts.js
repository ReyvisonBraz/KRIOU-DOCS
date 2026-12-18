const hasText = (value) => typeof value === "string" && value.trim().length > 0;

export function hasMeaningfulResumeDraft(data) {
  if (!data || typeof data !== "object") return false;

  if (["nome", "email", "telefone", "cidade", "linkedin", "objetivo", "cursos"]
    .some((key) => hasText(data[key]))) return true;

  const hasFilledItems = (items, keys) => Array.isArray(items) && items.some((item) => (
    item && typeof item === "object" && keys.some((key) => hasText(item[key]))
  ));
  if (hasFilledItems(data.experiencias, ["empresa", "cargo", "periodo", "descricao"])) return true;
  if (hasFilledItems(data.formacoes, ["instituicao", "curso", "periodo"])) return true;

  if (Array.isArray(data.habilidades) && data.habilidades.some(hasText)) return true;
  if (Array.isArray(data.idiomas) && data.idiomas.some((item) => (
    item && typeof item === "object" && (
      (hasText(item.idioma) && item.idioma !== "Português")
      || (hasText(item.nivel) && item.nivel !== "Nativo")
    )
  ))) return true;

  return false;
}

export function hasMeaningfulLegalDraft(data) {
  if (!data || typeof data !== "object") return false;

  return Object.entries(data).some(([key, value]) => {
    if (key === "_templateSnapshot" || key.startsWith("_draft")) return false;
    if (typeof value === "string") return hasText(value);
    if (typeof value === "number") return Number.isFinite(value) && value !== 0;
    if (typeof value === "boolean") return value;
    if (Array.isArray(value)) return value.length > 0;
    return value && typeof value === "object" && Object.keys(value).length > 0;
  });
}
