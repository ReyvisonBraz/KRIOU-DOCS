/**
 * Constrói mensagem LGPD-safe para envio pelo WhatsApp (sem expor CPF, RG ou endereço completo).
 */
export function buildSafeWhatsAppMessage({ title = "Documento", code = "" } = {}) {
  const lines = [
    `Olá! Segue o documento *${title}* para conferência.`,
  ];
  if (code) {
    lines.push(`Código de referência: ${code}`);
  }
  lines.push("Gerado com Kriou Docs.");
  return lines.join("\n");
}

function downloadBlobFallback(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Compartilha o PDF pelo WhatsApp:
 * - Mobile (Web Share API Level 2 com arquivos): anexa o PDF diretamente em 1 toque.
 * - Desktop (fallback): baixa o PDF e abre wa.me com mensagem pronta e segura.
 */
export async function shareDocumentViaWhatsApp({
  title = "Documento",
  code = "",
  pdfBlob,
  filename = "documento.pdf",
  phone = "",
}) {
  const text = buildSafeWhatsAppMessage({ title, code });

  if (
    pdfBlob
    && typeof File !== "undefined"
    && typeof navigator !== "undefined"
    && typeof navigator.share === "function"
  ) {
    const file = new File([pdfBlob], filename, { type: "application/pdf" });
    if (!navigator.canShare || navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title, text });
        return { mode: "native-share" };
      } catch (err) {
        if (err?.name === "AbortError") {
          return { mode: "cancelled" };
        }
      }
    }
  }

  if (pdfBlob) {
    downloadBlobFallback(pdfBlob, filename);
  }

  const digits = String(phone || "").replace(/\D/g, "");
  const cleanPhone = digits.length >= 10 && digits.length <= 11 ? `55${digits}` : digits;
  const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
  window.open(waUrl, "_blank", "noopener,noreferrer");
  return { mode: "desktop" };
}
