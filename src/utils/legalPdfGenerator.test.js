import { describe, expect, it } from "vitest";
import { LEGAL_DOCUMENTS, getSectionsForVariant } from "../data/legalDocuments";
import { generateMockFormData } from "./mockData";
import { generateLegalPDF, resolvePdfLineAlignment } from "./legalPdfGenerator";

const scenariosFor = (document, variant) => {
  const sections = getSectionsForVariant(document.id, variant.id);
  const complete = generateMockFormData(document.id, variant.id, sections);
  const normal = { ...complete };

  sections
    .flatMap((section) => section.fields || [])
    .filter((field) => !field.required)
    .forEach((field) => delete normal[field.key]);

  return { normal, complete };
};

describe("paginacao dos documentos juridicos", () => {
  for (const document of LEGAL_DOCUMENTS) {
    for (const variant of document.variants || []) {
      it(`${document.id}/${variant.id} usa no maximo duas paginas no cenario normal`, () => {
        const { normal } = scenariosFor(document, variant);
        const pdf = generateLegalPDF(normal, document, {}, variant.id);

        expect(pdf.getNumberOfPages()).toBeLessThanOrEqual(2);
      });

      it(`${document.id}/${variant.id} limita o cenario completo a tres paginas`, () => {
        const { complete } = scenariosFor(document, variant);
        const pdf = generateLegalPDF(complete, document, {}, variant.id);

        expect(pdf.getNumberOfPages()).toBeLessThanOrEqual(3);
      });
    }
  }
});

describe("alinhamento do texto jurídico", () => {
  it("justifica linhas intermediárias e preserva a última linha natural", () => {
    expect(resolvePdfLineAlignment("justify", "linha intermediária com palavras", 0, 2)).toBe("justify");
    expect(resolvePdfLineAlignment("justify", "última linha", 1, 2)).toBe("left");
  });

  it("não altera alinhamentos próprios de títulos, datas ou assinaturas", () => {
    expect(resolvePdfLineAlignment("center", "texto", 0, 2)).toBe("center");
    expect(resolvePdfLineAlignment("right", "texto", 0, 2)).toBe("right");
  });
});

describe('identificação persistente na emissão',()=>{
 it('usa o código salvo em cada emissão e nunca inventa código para uma prévia',()=>{
  const definition={id:'teste',name:'Teste',defaultVariant:'padrao',documentBody:{padrao:[{type:'title',text:'CONTRATO DE TESTE'},{type:'paragraph',text:'Texto do documento.'}]}};
  const data={_templateSnapshot:definition};
  const first=generateLegalPDF(data,definition,{},'padrao',{documentCode:'KRD-CB-000000042'}).output();
  const second=generateLegalPDF(data,definition,{},'padrao',{documentCode:'KRD-CB-000000042'}).output();
  expect(first).toContain('KRD-CB-000000042');expect(second).toContain('KRD-CB-000000042');
  const preview=generateLegalPDF(data,definition,{},'padrao').output();expect(preview).not.toContain('KRD-CB-');
 });
});

describe("cenários multiparte e assinatura a rogo", () => {
  const compraVenda = LEGAL_DOCUMENTS.find((d) => d.id === "compra-venda");

  it("gera PDF multipágina válido para 1 vendedor + 2 compradores com CPFs nas assinaturas", () => {
    const sections = getSectionsForVariant("compra-venda", "imovel");
    const base = generateMockFormData("compra-venda", "imovel", sections);
    const data = {
      ...base,
      vendedor_0_nome: "Reyvison Braz da Silva",
      vendedor_0_cpf: "111.222.333-44",
      comprador_0_nome: "Maria Clara Oliveira",
      comprador_0_cpf: "222.333.444-55",
      comprador_1_nome: "João Pedro Oliveira",
      comprador_1_cpf: "333.444.555-66",
    };

    const pdf = generateLegalPDF(data, compraVenda, {}, "imovel", { documentCode: "KRD-CB-201" });
    const raw = pdf.output();
    expect(pdf.getNumberOfPages()).toBeGreaterThanOrEqual(2);
    expect(pdf.getNumberOfPages()).toBeLessThanOrEqual(4);
    expect(raw).toContain("111.222.333-44");
    expect(raw).toContain("333.444.555-66");
  });

  it("gera PDF balanceado para 2 vendedores + 2 compradores", () => {
    const sections = getSectionsForVariant("compra-venda", "imovel");
    const base = generateMockFormData("compra-venda", "imovel", sections);
    const data = {
      ...base,
      vendedor_0_nome: "Ana Paula Souza",
      vendedor_0_cpf: "101.202.303-40",
      vendedor_1_nome: "Carlos Eduardo Souza",
      vendedor_1_cpf: "404.505.606-70",
      comprador_0_nome: "Beatriz Ferreira Lima",
      comprador_0_cpf: "707.808.909-10",
      comprador_1_nome: "Lucas Henrique Lima",
      comprador_1_cpf: "808.909.101-11",
    };

    const pdf = generateLegalPDF(data, compraVenda, {}, "imovel", { documentCode: "KRD-CB-202" });
    expect(pdf.getNumberOfPages()).toBeGreaterThanOrEqual(2);
    expect(pdf.getNumberOfPages()).toBeLessThanOrEqual(4);
    expect(pdf.output()).toContain("ASSINATURAS");
  });

  it("acomoda 3 vendedores + 3 compradores com assinatura a rogo e layout large", () => {
    const sections = getSectionsForVariant("compra-venda", "imovel");
    const base = generateMockFormData("compra-venda", "imovel", sections);
    const data = {
      ...base,
      vendedor_0_nome: "Vendedor Um Pereira da Costa",
      vendedor_0_cpf: "111.111.111-01",
      vendedor_1_nome: "Vendedor Dois Pereira da Costa",
      vendedor_1_cpf: "111.111.111-02",
      vendedor_2_nome: "Vendedor Tres Pereira da Costa",
      vendedor_2_cpf: "111.111.111-03",
      comprador_0_nome: "Comprador Um Almeida Neto",
      comprador_0_cpf: "222.222.222-01",
      comprador_1_nome: "Comprador Dois Almeida Neto",
      comprador_1_cpf: "222.222.222-02",
      comprador_2_nome: "Comprador Tres Almeida Neto",
      comprador_2_cpf: "222.222.222-03",
      _signatureLayout: "large",
      _signatureAtRequestEnabled: "yes",
      _signatureAtRequestPartyName: "Vendedor Um Pereira da Costa",
      _signatureAtRequestPartyRole: "VENDEDOR(A)",
      _signatureAtRequestSignerName: "Procurador Assinante Rogo",
      _signatureAtRequestSignerCpf: "999.000.111-22",
      _signatureAtRequestReason: "impossibilidade motora temporária",
    };

    const pdf = generateLegalPDF(data, compraVenda, {}, "imovel", { documentCode: "KRD-CB-303" });
    const raw = pdf.output();
    expect(pdf.getNumberOfPages()).toBeGreaterThanOrEqual(2);
    expect(pdf.getNumberOfPages()).toBeLessThanOrEqual(5);
    expect(raw).toContain("ASSINANTE A ROGO");
    expect(raw).toContain("Procurador Assinante Rogo");
    expect(raw).toContain("999.000.111-22");
  });
});
