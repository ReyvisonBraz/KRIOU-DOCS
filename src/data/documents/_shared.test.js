import { describe, expect, it } from "vitest";
import { pessoaFisicaFields, pessoaFisicaFieldsRepeated } from "./_shared";

describe("campos de identificação das partes", () => {
  it("exige documento de identidade e estado civil para cada pessoa física principal", () => {
    const fields = pessoaFisicaFields("parte", "Parte");
    const byKey = Object.fromEntries(fields.map((field) => [field.key, field]));

    expect(byKey.parte_rg).toMatchObject({ required: true, disableable: false });
    expect(byKey.parte_estado_civil).toMatchObject({ required: true, disableable: false });
    expect(byKey.parte_rg.hint).toContain("CIN");
  });

  it("exige RG e estado civil da primeira parte em grupos repetidos", () => {
    const fields = pessoaFisicaFieldsRepeated("parte", "Parte", 3);
    const byKey = Object.fromEntries(fields.map((field) => [field.key, field]));

    expect(byKey.parte_0_rg).toMatchObject({ required: true, disableable: false });
    expect(byKey.parte_0_estado_civil).toMatchObject({ required: true, disableable: false });
    // As demais partes só são exigidas quando a pessoa é adicionada no fluxo.
    expect(byKey.parte_1_rg.required).toBe(false);
    expect(byKey.parte_1_estado_civil.required).toBe(false);
  });
});
