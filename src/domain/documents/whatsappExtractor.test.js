import { describe, expect, it } from "vitest";
import { extractFromWhatsAppText, cleanWhatsAppText } from "./whatsappExtractor";
import compraVenda from "../../data/documents/compra-venda";
import recibo from "../../data/documents/recibo";

const getCompraVendaFields = (variantId) => [
  ...compraVenda.commonSections.flatMap((s) => s.fields),
  ...(compraVenda.variantSections[variantId] || []).flatMap((s) => s.fields),
];

const getReciboFields = (variantId = "pagamento") => [
  ...recibo.commonSections.flatMap((s) => s.fields),
  ...(recibo.variantSections[variantId] || []).flatMap((s) => s.fields),
];

describe("cleanWhatsAppText", () => {
  it("remove prefixos de timestamp e formatação do WhatsApp", () => {
    const cleaned = cleanWhatsAppText(
      "[14:32, 10/12/2026] João Silva: *Venda de veículo* para Maria Souza"
    );
    expect(cleaned).toBe("Venda de veículo para Maria Souza");
  });
});

describe("extractFromWhatsAppText", () => {
  it("mapeia vendedor_0, comprador_0, CPFs, valor_total e forma_pagamento válida em Compra e Venda", () => {
    const fields = getCompraVendaFields("veiculo");
    const text =
      "[10:15, 11/12/2026] Cliente: Venda de veículo Honda Civic 2021 placa ABC1D23 pelo vendedor Marcos Oliveira CPF 529.982.247-25 para o comprador Rafael Santos CPF 111.444.777-35 pelo valor de 95 mil reais à vista via PIX.";

    const { suggestions } = extractFromWhatsAppText(text, fields);
    const byKey = Object.fromEntries(suggestions.map((s) => [s.key, s]));

    expect(byKey.vendedor_0_nome.value).toBe("Marcos Oliveira");
    expect(byKey.vendedor_0_cpf.value).toBe("529.982.247-25");
    expect(byKey.comprador_0_nome.value).toBe("Rafael Santos");
    expect(byKey.comprador_0_cpf.value).toBe("111.444.777-35");
    expect(byKey.valor_total.value).toContain("95.000,00");
    expect(byKey.forma_pagamento.value).toBe("À vista");
    expect(byKey.placa.value).toBe("ABC1D23");
    expect(byKey.vendedor_0_nome.source).toBeTruthy();
  });

  it("gera também valor_extenso automático em Recibo", () => {
    const fields = getReciboFields("pagamento");
    const text =
      "Recebedor: Ana Paula Costa CPF 529.982.247-25. Pagador: Bruno Alves CPF 111.444.777-35. Valor R$ 3.500,00 via PIX.";

    const { suggestions } = extractFromWhatsAppText(text, fields);
    const byKey = Object.fromEntries(suggestions.map((s) => [s.key, s]));

    expect(byKey.nome_recebedor.value).toBe("Ana Paula Costa");
    expect(byKey.cpf_recebedor.value).toBe("529.982.247-25");
    expect(byKey.nome_pagador.value).toBe("Bruno Alves");
    expect(byKey.valor_recibo.value).toContain("3.500,00");
    expect(byKey.valor_extenso.value).toBe("três mil e quinhentos reais");
    expect(byKey.forma_pgto_recibo.value).toBe("PIX");
  });

  it("nunca inventa dados quando não há correspondência", () => {
    const fields = getCompraVendaFields("imovel");
    const { suggestions } = extractFromWhatsAppText("olá bom dia tudo bem", fields);
    expect(suggestions).toEqual([]);
  });
});
