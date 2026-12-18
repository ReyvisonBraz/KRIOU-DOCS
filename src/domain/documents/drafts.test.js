import { describe, expect, it } from "vitest";
import { INITIAL_FORM_DATA } from "../../data/constants.js";
import { hasMeaningfulLegalDraft, hasMeaningfulResumeDraft } from "./drafts.js";

describe("detecção de conteúdo em rascunhos", () => {
  it("ignora a estrutura padrão de um currículo vazio e aceita conteúdo preenchido", () => {
    expect(hasMeaningfulResumeDraft(INITIAL_FORM_DATA)).toBe(false);
    expect(hasMeaningfulResumeDraft({ ...INITIAL_FORM_DATA, nome: "Pessoa Teste" })).toBe(true);
    expect(hasMeaningfulResumeDraft({ ...INITIAL_FORM_DATA, experiencias: [{ empresa: "Exemplo" }] })).toBe(true);
  });

  it("ignora formulário jurídico vazio e snapshots técnicos, mas preserva campos preenchidos", () => {
    expect(hasMeaningfulLegalDraft({})).toBe(false);
    expect(hasMeaningfulLegalDraft({ nome: "  ", observacao: "" })).toBe(false);
    expect(hasMeaningfulLegalDraft({ _templateSnapshot: { name: "Modelo" } })).toBe(false);
    expect(hasMeaningfulLegalDraft({ comprador_nome: "Pessoa Teste" })).toBe(true);
  });
});
