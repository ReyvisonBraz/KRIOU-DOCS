import { describe, expect, it } from "vitest";
import {
  choosePdfDensityProfile,
  derivePartyCpfKey,
  estimateCanvasSummary,
  planSignatureRows,
  resolveSignaturePartyGroup,
} from "./documentLayout";

describe("derivePartyCpfKey", () => {
  it("deriva chaves de CPF para padrões sufixo e prefixo", () => {
    expect(derivePartyCpfKey("vendedor_0_nome")).toEqual(["vendedor_0_cpf", "vendedor_0_cpf_cnpj"]);
    expect(derivePartyCpfKey("contratante_nome")).toEqual(["contratante_cpf", "contratante_cpf_cnpj"]);
    expect(derivePartyCpfKey("nome_recebedor")).toEqual(["cpf_recebedor"]);
    expect(derivePartyCpfKey("titulo")).toEqual([]);
  });
});

describe("resolveSignaturePartyGroup", () => {
  it("agrupa múltiplas partes pelo fieldKey ou papel normalizado", () => {
    expect(resolveSignaturePartyGroup({ fieldKey: "vendedor_0_nome", role: "VENDEDOR(A)" })).toBe("vendedor");
    expect(resolveSignaturePartyGroup({ fieldKey: "vendedor_1_nome", role: "VENDEDOR(A) 2" })).toBe("vendedor");
    expect(resolveSignaturePartyGroup({ fieldKey: "comprador_2_nome", role: "COMPRADOR(A) 3" })).toBe("comprador");
    expect(resolveSignaturePartyGroup({ role: "VENDEDOR(A) 2" })).toBe("vendedor");
  });
});

describe("planSignatureRows", () => {
  it("centraliza 1 único assinante", () => {
    const rows = planSignatureRows([{ name: "Outorgante", role: "OUTORGANTE", fieldKey: "outorgante_nome", cpf: "111.111.111-11" }]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ columns: 1, centered: true });
    expect(rows[0].items[0].displayCpf).toBe("111.111.111-11");
  });

  it("alinha 1+1 lado a lado", () => {
    const rows = planSignatureRows([
      { name: "Ana", role: "VENDEDOR(A)", fieldKey: "vendedor_0_nome" },
      { name: "Bruno", role: "COMPRADOR(A)", fieldKey: "comprador_0_nome" },
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ columns: 2, centered: false });
    expect(rows[0].items.map((i) => i.name)).toEqual(["Ana", "Bruno"]);
  });

  it("agrupa 2 vendedores na linha 1 e centraliza 1 comprador na linha 2 (2+1)", () => {
    const rows = planSignatureRows([
      { name: "Vendedor 1", role: "VENDEDOR(A)", fieldKey: "vendedor_0_nome" },
      { name: "Vendedor 2", role: "VENDEDOR(A) 2", fieldKey: "vendedor_1_nome" },
      { name: "Comprador 1", role: "COMPRADOR(A)", fieldKey: "comprador_0_nome" },
    ]);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ columns: 2, centered: false });
    expect(rows[0].items.map((i) => i.name)).toEqual(["Vendedor 1", "Vendedor 2"]);
    expect(rows[1]).toMatchObject({ columns: 1, centered: true });
    expect(rows[1].items.map((i) => i.name)).toEqual(["Comprador 1"]);
  });

  it("centraliza 1 vendedor na linha 1 e pareia 2 compradores na linha 2 (1+2)", () => {
    const rows = planSignatureRows([
      { name: "Vendedor 1", role: "VENDEDOR(A)", fieldKey: "vendedor_0_nome" },
      { name: "Comprador 1", role: "COMPRADOR(A)", fieldKey: "comprador_0_nome" },
      { name: "Comprador 2", role: "COMPRADOR(A) 2", fieldKey: "comprador_1_nome" },
    ]);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ columns: 1, centered: true });
    expect(rows[0].items.map((i) => i.name)).toEqual(["Vendedor 1"]);
    expect(rows[1]).toMatchObject({ columns: 2, centered: false });
    expect(rows[1].items.map((i) => i.name)).toEqual(["Comprador 1", "Comprador 2"]);
  });

  it("organiza 2+2 em duas linhas balanceadas de 2 colunas", () => {
    const rows = planSignatureRows([
      { name: "V1", role: "VENDEDOR(A)", fieldKey: "vendedor_0_nome" },
      { name: "V2", role: "VENDEDOR(A) 2", fieldKey: "vendedor_1_nome" },
      { name: "C1", role: "COMPRADOR(A)", fieldKey: "comprador_0_nome" },
      { name: "C2", role: "COMPRADOR(A) 2", fieldKey: "comprador_1_nome" },
    ]);
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.columns === 2 && !r.centered)).toBe(true);
  });

  it("organiza 3+2 e 3+3 sem linhas órfãs desalinhadas", () => {
    const parties32 = [
      { name: "V1", role: "VENDEDOR(A)", fieldKey: "vendedor_0_nome" },
      { name: "V2", role: "VENDEDOR(A) 2", fieldKey: "vendedor_1_nome" },
      { name: "V3", role: "VENDEDOR(A) 3", fieldKey: "vendedor_2_nome" },
      { name: "C1", role: "COMPRADOR(A)", fieldKey: "comprador_0_nome" },
      { name: "C2", role: "COMPRADOR(A) 2", fieldKey: "comprador_1_nome" },
    ];
    const rows32 = planSignatureRows(parties32);
    expect(rows32.map((r) => [r.columns, r.centered, r.items.map((i) => i.name)])).toEqual([
      [2, false, ["V1", "V2"]],
      [1, true, ["V3"]],
      [2, false, ["C1", "C2"]],
    ]);

    const parties33 = [...parties32, { name: "C3", role: "COMPRADOR(A) 3", fieldKey: "comprador_2_nome" }];
    const rows33 = planSignatureRows(parties33);
    expect(rows33.map((r) => [r.columns, r.centered, r.items.map((i) => i.name)])).toEqual([
      [2, false, ["V1", "V2"]],
      [1, true, ["V3"]],
      [2, false, ["C1", "C2"]],
      [1, true, ["C3"]],
    ]);
  });

  it("isola todos em 1 coluna centralizada no modo large", () => {
    const rows = planSignatureRows(
      [
        { name: "Ana", role: "VENDEDOR(A)", fieldKey: "vendedor_0_nome" },
        { name: "Bruno", role: "COMPRADOR(A)", fieldKey: "comprador_0_nome" },
      ],
      { layoutMode: "large" },
    );
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.columns === 1 && r.centered)).toBe(true);
  });

  it("promove assinatura a rogo para linha individual com texto assistido", () => {
    const rows = planSignatureRows(
      [
        { name: "José", role: "VENDEDOR(A)", fieldKey: "vendedor_0_nome" },
        { name: "Maria", role: "VENDEDOR(A) 2", fieldKey: "vendedor_1_nome" },
        { name: "Carlos", role: "COMPRADOR(A)", fieldKey: "comprador_0_nome" },
      ],
      {
        signatureAtRequest: {
          enabled: true,
          partyName: "José",
          partyRole: "VENDEDOR(A)",
          signerName: "Pedro Silva",
          signerCpf: "999.888.777-66",
          reason: "impossibilidade motora",
        },
      },
    );
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ columns: 1, centered: true });
    expect(rows[0].items[0]).toMatchObject({
      isAtRequest: true,
      displayName: "Pedro Silva",
      displayRole: "ASSINANTE A ROGO",
      displayCpf: "999.888.777-66",
    });
    expect(rows[0].items[0].assistedText).toContain("A rogo de José (VENDEDOR(A))");
    expect(rows[1].items[0].name).toBe("Maria");
    expect(rows[2].items[0].name).toBe("Carlos");
  });
});

describe("choosePdfDensityProfile & estimateCanvasSummary", () => {
  it("escolhe densidade confortável para documentos leves e compacta para extensos", () => {
    expect(choosePdfDensityProfile([{ type: "paragraph", text: "Texto curto." }], { partyCount: 2 })).toBe("comfortable");
    expect(
      choosePdfDensityProfile([{ type: "clause", text: "A".repeat(3200) }], { partyCount: 2 }),
    ).toBe("balanced");
    expect(
      choosePdfDensityProfile([{ type: "clause", text: "A".repeat(4800) }], { partyCount: 4 }),
    ).toBe("compact");
  });

  it("calcula resumo estrutural do canvas para paginação estimada", () => {
    const summary = estimateCanvasSummary(
      [
        { type: "title", text: "CONTRATO" },
        { type: "clause", number: "1ª", title: "OBJETO", text: "Conteúdo." },
        { type: "signatures", parties: [{ name: "A" }, { name: "B" }, { name: "C" }, { name: "D" }] },
      ],
      { signatureRows: [{ columns: 2, items: [{}, {}] }, { columns: 2, items: [{}, {}] }], hasLegislation: true },
    );
    expect(summary).toEqual({
      estimatedPages: 1,
      partyCount: 4,
      signatureRowCount: 2,
      clauseCount: 1,
    });
  });
});
