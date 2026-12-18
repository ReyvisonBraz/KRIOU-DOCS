import { afterEach, describe, expect, it, vi } from "vitest";
import { buildSafeWhatsAppMessage, shareDocumentViaWhatsApp } from "./whatsappShare";

describe("whatsappShare", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("gera mensagem LGPD-safe sem CPF ou RG", () => {
    const msg = buildSafeWhatsAppMessage({
      title: "Contrato de Compra e Venda",
      code: "KRD-DC-000000123",
    });
    expect(msg).toContain("Contrato de Compra e Venda");
    expect(msg).toContain("KRD-DC-000000123");
    expect(msg).not.toMatch(/\d{3}\.\d{3}\.\d{3}-\d{2}/);
  });

  it("usa Web Share API Level 2 quando o navegador suporta envio de arquivo PDF", async () => {
    const shareMock = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", {
      canShare: vi.fn().mockReturnValue(true),
      share: shareMock,
    });

    const result = await shareDocumentViaWhatsApp({
      title: "Recibo",
      code: "KRD-DC-1",
      pdfBlob: new Blob(["pdf"], { type: "application/pdf" }),
      filename: "recibo.pdf",
    });

    expect(result).toEqual({ mode: "native-share" });
    expect(shareMock).toHaveBeenCalledTimes(1);
  });
});
