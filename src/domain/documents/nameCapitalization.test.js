import { describe, expect, it } from "vitest";
import { suggestPersonNameCapitalization } from "./nameCapitalization";

describe("suggestPersonNameCapitalization", () => {
  it("capitaliza iniciais e mantém partículas comuns em minúsculas", () => {
    expect(suggestPersonNameCapitalization("ana da silva")).toBe("Ana da Silva");
  });

  it("preserva acentos, hífens e prefixos com apóstrofo", () => {
    expect(suggestPersonNameCapitalization("maria-joão d'ávila")).toBe("Maria-João d'Ávila");
  });

  it("não altera nomes já capitalizados nem normaliza o restante das letras", () => {
    expect(suggestPersonNameCapitalization("Maria da Silva")).toBeNull();
    expect(suggestPersonNameCapitalization("mARIA da Silva")).toBe("MARIA da Silva");
  });

  it("não sugere texto vazio", () => {
    expect(suggestPersonNameCapitalization("  ")).toBeNull();
    expect(suggestPersonNameCapitalization(null)).toBeNull();
  });
});
