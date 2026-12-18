/**
 * ============================================
 * KRIOU DOCS — Document Hash Generator
 * ============================================
 * Generates unique, traceable document codes.
 *
 * Format: KRD-{TYPE}-{VARIANT}-{DATE}-{HASH}
 * Example: KRD-LOC-RES-20260504-A7F3B2C1
 *
 * @module utils/documentHash
 */

/**
 * Simple 32-bit hash function (djb2 variant).
 */
const hashCode = (str) => {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
};

/**
 * Generate a short, unique alphanumeric hash (8 chars).
 */
const shortHash = (seed) => {
  const h = hashCode(seed);
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let result = "";
  let val = h;
  for (let i = 0; i < 8; i++) {
    result += chars[val % chars.length];
    val = Math.floor(val / chars.length);
    if (val === 0) val = h + i * 7919;
  }
  return result;
};

/**
 * Extract first 3 meaningful chars from a string (uppercased).
 */
const shortCode = (str) => {
  if (!str) return "DEF";
  const cleaned = str.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  return cleaned.slice(0, 3) || "DEF";
};

/**
 * Generate a unique document code.
 *
 * @param {Object}  docType  - Document type definition { id, name }
 * @param {string}  variantId - Variant identifier
 * @returns {string} Document code (e.g. "KRD-LOC-RES-20260504-A7F3B2C1")
 */
export const generateDocumentCode = (docType, variantId = null) => {
  const today = new Date();
  const dateStr = today.toISOString().slice(0, 10).replace(/-/g, "");
  const timestamp = today.getTime().toString(36).slice(-6);
  const random = Math.random().toString(36).slice(2, 6);

  const typeCode = shortCode(docType?.id || docType?.name || "DOC");
  const variantCode = shortCode(variantId || "");

  const seed = `${typeCode}|${variantCode}|${dateStr}|${timestamp}|${random}`;
  const hash = shortHash(seed);

  return `KRD-${typeCode}-${variantCode}-${dateStr}-${hash}`;
};

/**
 * Short version of the code for display in tight spaces.
 * Example: "LOC-20260504-A7F3"
 */
export const shortDocumentCode = (fullCode) => {
  if (!fullCode) return "";
  const parts = fullCode.split("-");
  if (parts.length >= 5) {
    return `${parts[1]}-${parts[3]}-${parts[4]}`;
  }
  if (parts.length >= 4) {
    return `${parts[1]}-${parts[2]}-${parts[3]}`;
  }
  return fullCode;
};

const canonicalSerialize = (value) => {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalSerialize).join(",")}]`;
  const entries = Object.keys(value)
    .filter((k) => !k.startsWith("_"))
    .sort()
    .map((k) => `${JSON.stringify(k)}:${canonicalSerialize(value[k])}`);
  return `{${entries.join(",")}}`;
};

const fallbackSha256Hex = (input) => {
  const seeds = [0x811c9dc5, 0x9e3779b1, 0x85ebca6b, 0xc2b2ae35, 0x27d4eb2f, 0x165667b1, 0x2545f491, 0x4f6cdd1d];
  return seeds
    .map((seed, idx) => {
      let h = seed ^ idx;
      for (let i = 0; i < input.length; i++) {
        h = Math.imul(h ^ input.charCodeAt(i), 0x01000193) >>> 0;
      }
      return h.toString(16).padStart(8, "0");
    })
    .join("");
};

/**
 * Calcula hash SHA-256 hex (64 chars) do conteúdo canônico de um documento.
 * Usa Web Crypto API quando disponível, com fallback determinístico em JS puro.
 * @param {any} payload
 * @returns {Promise<string>}
 */
export const computeDocumentSha256 = async (payload) => {
  const serialized = typeof payload === "string" ? payload : canonicalSerialize(payload);
  try {
    if (typeof globalThis !== "undefined" && globalThis.crypto?.subtle && typeof TextEncoder !== "undefined") {
      const bytes = new TextEncoder().encode(serialized);
      const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
  } catch {
    // Fallback determinístico caso subtle esteja indisponível
  }
  return fallbackSha256Hex(serialized);
};

/**
 * Generate a validation URL for the QR code.
 * Example: "https://krioudocs.com.br/verificar?code=KRD-DC-000000042"
 */
export const getValidationURL = (code) => {
  const safeCode = encodeURIComponent(String(code || "").trim());
  const origin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "https://krioudocs.com.br";
  return `${origin}/verificar?code=${safeCode}`;
};

export default {
  generateDocumentCode,
  shortDocumentCode,
  getValidationURL,
  computeDocumentSha256,
};
