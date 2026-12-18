// @vitest-environment jsdom

import { beforeEach, describe, expect, it } from "vitest";
import { TemplateService } from "./TemplateService.js";

describe("TemplateService catálogo do cliente", () => {
  beforeEach(() => {
    window.localStorage.clear();
    TemplateService.applyPublished([]);
  });

  it("reflete ativações locais de modelos padrão no catálogo do cliente", () => {
    expect(TemplateService.getActiveTemplates().map((template) => template.id)).toEqual(["compra-venda"]);

    TemplateService.setTemplateActive("locacao", true);

    expect(TemplateService.getActiveTemplates().map((template) => template.id)).toContain("locacao");
  });

  it("não mostra modelos personalizados ainda não publicados ao cliente", () => {
    const draft = TemplateService.createTemplate({ name: "Modelo de Teste" });

    expect(TemplateService.getAllTemplates({ includeDrafts: true }).some((template) => template.id === draft.id)).toBe(true);
    expect(TemplateService.getActiveTemplates().some((template) => template.id === draft.id)).toBe(false);
  });
});
