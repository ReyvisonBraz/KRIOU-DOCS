import { afterEach, describe, expect, it, vi } from "vitest";
import { verifyDocumentByCode } from "./DocumentVerificationService";
import { supabase } from "../lib/supabase";

describe("DocumentVerificationService.verifyDocumentByCode", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rejeita código inválido sem consultar RPC nem tabela", async () => {
    const rpcSpy = vi.spyOn(supabase, "rpc");
    const fromSpy = vi.spyOn(supabase, "from");
    const result = await verifyDocumentByCode("AB");
    expect(result).toEqual({ found: false, code: "AB", reason: "invalid_code" });
    expect(rpcSpy).not.toHaveBeenCalled();
    expect(fromSpy).not.toHaveBeenCalled();
  });

  it("retorna selo público pela RPC verify_document_by_code com hash SHA-256 e zero PII", async () => {
    const validHash = "a".repeat(64);
    const rpcSpy = vi.spyOn(supabase, "rpc").mockResolvedValue({
      data: {
        code: "KRD-DC-000000042",
        status: "finalizado",
        type: "legal",
        document_type: "compra-venda",
        document_type_name: "Compra e Venda",
        variant_name: "Imóvel",
        revision: 3,
        created_at: "2026-12-10T10:00:00Z",
        updated_at: "2026-12-12T15:30:00Z",
        content_hash: validHash,
      },
      error: null,
    });
    const fromSpy = vi.spyOn(supabase, "from");

    const res = await verifyDocumentByCode("krd-dc-000000042");
    expect(rpcSpy).toHaveBeenCalledWith("verify_document_by_code", { p_code: "KRD-DC-000000042" });
    expect(fromSpy).not.toHaveBeenCalled();
    expect(res).toEqual({
      found: true,
      code: "KRD-DC-000000042",
      status: "finalizado",
      documentTypeName: "Compra e Venda",
      variantName: "Imóvel",
      title: "Compra e Venda",
      revision: 3,
      issuedAt: "2026-12-10T10:00:00Z",
      updatedAt: "2026-12-12T15:30:00Z",
      contentHash: validHash,
    });
  });

  it("retorna not_found quando RPC retorna null", async () => {
    vi.spyOn(supabase, "rpc").mockResolvedValue({ data: null, error: null });
    const fromSpy = vi.spyOn(supabase, "from");

    const res = await verifyDocumentByCode("KRD-NAO-EXISTE");
    expect(res).toEqual({ found: false, code: "KRD-NAO-EXISTE", reason: "not_found" });
    expect(fromSpy).not.toHaveBeenCalled();
  });

  it("usa fallback compatível quando RPC retorna PGRST202 sem expor PII (CPF, RG, endereço)", async () => {
    vi.spyOn(supabase, "rpc").mockResolvedValue({
      data: null,
      error: { code: "PGRST202", message: "Could not find the function public.verify_document_by_code" },
    });

    const maybeSingle = vi.fn().mockResolvedValue({
      data: {
        id: "doc-1",
        code: "KRD-DC-000000042",
        type: "legal",
        status: "finalizado",
        revision: 2,
        document_type: "compra-venda",
        document_type_name: "Compra e Venda",
        variant_name: "Imóvel",
        created_at: "2026-12-10T10:00:00Z",
        updated_at: "2026-12-12T15:30:00Z",
        legal_data: {
          vendedor_0_nome: "Reyvison Braz",
          vendedor_0_cpf: "123.456.789-09",
          vendedor_0_rg: "1234567 SSP/SP",
          vendedor_0_endereco: "Rua Secreta, 999",
        },
      },
      error: null,
    });
    const eq = vi.fn(() => ({ maybeSingle }));
    const select = vi.fn(() => ({ eq }));
    vi.spyOn(supabase, "from").mockReturnValue({ select });

    const res = await verifyDocumentByCode("krd-dc-000000042");
    expect(res.found).toBe(true);
    expect(res.code).toBe("KRD-DC-000000042");
    expect(res.documentTypeName).toBe("Compra e Venda");
    expect(res.revision).toBe(2);
    expect(res.contentHash).toMatch(/^[a-f0-9]{64}$/);

    const serialized = JSON.stringify(res);
    expect(serialized).not.toContain("123.456.789-09");
    expect(serialized).not.toContain("1234567 SSP/SP");
    expect(serialized).not.toContain("Rua Secreta");
  });
});
