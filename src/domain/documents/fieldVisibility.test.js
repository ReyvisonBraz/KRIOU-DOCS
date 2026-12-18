import { describe, expect, it } from "vitest";
import { isFieldVisible } from "./fieldVisibility";

describe("isFieldVisible", () => {
  it("retorna true quando campo não possui regra showIf", () => {
    expect(isFieldVisible({ key: "nome" }, {})).toBe(true);
  });

  it("avalia equals, notEquals, in, notIn e truthy", () => {
    const signalField = { key: "valor_sinal", showIf: { field: "forma_pagamento", notEquals: "À vista" } };
    expect(isFieldVisible(signalField, { forma_pagamento: "À vista" })).toBe(false);
    expect(isFieldVisible(signalField, { forma_pagamento: "Com Sinal + Parcelas" })).toBe(true);
    expect(isFieldVisible(signalField, {})).toBe(true);

    expect(isFieldVisible({ showIf: { field: "tipo", equals: "Comercial" } }, { tipo: "Comercial" })).toBe(true);
    expect(isFieldVisible({ showIf: { field: "tipo", equals: "Comercial" } }, { tipo: "Residencial" })).toBe(false);
    expect(isFieldVisible({ showIf: { field: "tipo", in: ["A", "B"] } }, { tipo: "B" })).toBe(true);
    expect(isFieldVisible({ showIf: { field: "tipo", notIn: ["A", "B"] } }, { tipo: "A" })).toBe(false);
    expect(isFieldVisible({ showIf: { field: "cnpj", truthy: true } }, { cnpj: "" })).toBe(false);
    expect(isFieldVisible({ showIf: { field: "cnpj", truthy: true } }, { cnpj: "123" })).toBe(true);
  });

  it("suporta função predicado customizada", () => {
    const f = { showIf: (data) => Boolean(data.a && !data.b) };
    expect(isFieldVisible(f, { a: "1", b: "" })).toBe(true);
    expect(isFieldVisible(f, { a: "1", b: "2" })).toBe(false);
  });
});
