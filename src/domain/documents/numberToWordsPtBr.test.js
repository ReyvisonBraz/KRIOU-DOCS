import { describe, expect, it } from "vitest";
import { moneyToWordsPtBr, MONEY_TO_EXTENSO_KEYS } from "./numberToWordsPtBr";

describe("moneyToWordsPtBr", () => {
  it("converte valores monetários em extenso formal pt-BR", () => {
    expect(moneyToWordsPtBr("R$ 3.500,00")).toBe("três mil e quinhentos reais");
    expect(moneyToWordsPtBr(1234.56)).toBe(
      "um mil, duzentos e trinta e quatro reais e cinquenta e seis centavos"
    );
    expect(moneyToWordsPtBr(1.01)).toBe("um real e um centavo");
    expect(moneyToWordsPtBr(1000000)).toBe("um milhão de reais");
    expect(moneyToWordsPtBr("R$ 0,50")).toBe("cinquenta centavos");
  });

  it("retorna string vazia para entradas vazias, inválidas ou não positivas", () => {
    expect(moneyToWordsPtBr("")).toBe("");
    expect(moneyToWordsPtBr(null)).toBe("");
    expect(moneyToWordsPtBr(0)).toBe("");
    expect(moneyToWordsPtBr(-50)).toBe("");
  });

  it("mapeia campos monetários aos campos por extenso correspondentes", () => {
    expect(MONEY_TO_EXTENSO_KEYS.valor_recibo).toBe("valor_extenso");
    expect(MONEY_TO_EXTENSO_KEYS.remuneracao_temp).toBe("valor_extenso_temp");
  });
});
