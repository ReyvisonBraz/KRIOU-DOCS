/**
 * Leitura óptica (OCR) 100% local via Web Worker com importação lazy de `tesseract.js`.
 * Nenhuma imagem sai do dispositivo do usuário e zero bytes de OCR entram no bundle inicial.
 */
export async function recognizeDocumentImage(file, { lang = "por", onProgress } = {}) {
  if (!file) return { text: "", confidence: 0 };

  const tesseract = await import("tesseract.js");
  const createWorker = tesseract.createWorker || tesseract.default?.createWorker;
  if (typeof createWorker !== "function") {
    throw new Error("Motor OCR indisponível neste navegador.");
  }

  const worker = await createWorker(lang, 1, {
    logger: (message) => {
      if (message?.status === "recognizing text" && typeof message.progress === "number") {
        onProgress?.(Math.min(100, Math.max(0, Math.round(message.progress * 100))));
      }
    },
  });

  try {
    const result = await worker.recognize(file);
    const text = String(result?.data?.text || "").trim();
    const confidence = Number(result?.data?.confidence || 0);
    onProgress?.(100);
    return { text, confidence };
  } finally {
    await worker.terminate();
  }
}
