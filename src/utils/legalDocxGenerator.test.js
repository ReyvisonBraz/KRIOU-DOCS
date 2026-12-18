import { describe, expect, it } from "vitest";
import { generateLegalDocxBlob } from "./legalDocxGenerator";

describe("legalDocxGenerator", () => {
  it("gera um Blob OOXML válido a partir dos blocos do contrato", async () => {
    const blob = await generateLegalDocxBlob({
      title: "Contrato de Compra e Venda",
      legislation: "Código Civil, arts. 481 a 532",
      documentCode: "KRD-DC-000000001",
      revision: 2,
      blocks: [
        { type: "title", text: "CONTRATO DE COMPRA E VENDA" },
        { type: "paragraph", text: "Entre **Ana** e *Bruno*, com valor __quitado__." },
        {
          type: "clause",
          number: "PRIMEIRA",
          title: "DO OBJETO",
          text: "O imóvel descrito.",
          paragraphs: ["Parágrafo único."],
        },
        {
          type: "signatures",
          parties: [{ name: "Ana", role: "VENDEDORA", cpf: "529.982.247-25" }],
        },
      ],
    });

    expect(blob).toBeInstanceOf(Blob);
    expect(blob.size).toBeGreaterThan(1000);
  });

  it("gera Blob OOXML multiparte com 2 vendedores, 2 compradores, testemunhas e assinatura a rogo", async () => {
    const blob = await generateLegalDocxBlob({
      title: "Contrato de Compra e Venda — Imóvel",
      legislation: "Código Civil, arts. 481 a 532",
      documentCode: "KRD-DC-000000222",
      revision: 1,
      signatureAtRequest: {
        enabled: true,
        partyName: "Vendedor Um",
        partyRole: "VENDEDOR(A)",
        signerName: "Assinante Rogo",
        signerCpf: "999.888.777-66",
        reason: "não poder assinar",
      },
      blocks: [
        { type: "title", text: "CONTRATO DE COMPRA E VENDA DE IMÓVEL" },
        { type: "clause", number: "PRIMEIRA", title: "DO OBJETO", text: "Texto principal.", paragraphs: ["§ 1º Detalhe."] },
        { type: "closing", text: "E por estarem justas, assinam." },
        { type: "date", text: "São Paulo, 13 de dezembro de 2026" },
        {
          type: "signatures",
          parties: [
            { name: "Vendedor Um", role: "VENDEDOR(A)", cpf: "111.111.111-11", fieldKey: "vendedor_0_nome" },
            { name: "Vendedor Dois", role: "VENDEDOR(A) 2", cpf: "222.222.222-22", fieldKey: "vendedor_1_nome" },
            { name: "Comprador Um", role: "COMPRADOR(A)", cpf: "333.333.333-33", fieldKey: "comprador_0_nome" },
            { name: "Comprador Dois", role: "COMPRADOR(A) 2", cpf: "444.444.444-44", fieldKey: "comprador_1_nome" },
          ],
        },
        { type: "witnesses", count: 2 },
      ],
    });

    expect(blob).toBeInstanceOf(Blob);
    expect(blob.size).toBeGreaterThan(1500);
  });
});
