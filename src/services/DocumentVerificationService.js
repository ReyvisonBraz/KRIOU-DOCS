import { supabase, isSupabaseConfigured } from "../lib/supabase";
import StorageService from "../utils/storage";
import { computeDocumentSha256 } from "../utils/documentHash";

/**
 * Verifica autenticidade de um documento emitido pelo seu código público `KRD-...`.
 * Nunca retorna dados pessoais sensíveis (CPF, RG, endereços, e-mails ou texto íntegro).
 * @param {string} rawCode
 */
export async function verifyDocumentByCode(rawCode) {
  const code = String(rawCode || "").trim().toUpperCase();
  if (code.length < 4) {
    return { found: false, code, reason: "invalid_code" };
  }

  let record = null;
  let shouldFallbackToTable = false;

  if (typeof supabase.rpc === "function") {
    try {
      const { data: rpcData, error: rpcError } = await supabase.rpc("verify_document_by_code", {
        p_code: code,
      });

      if (!rpcError && rpcData) {
        record = Array.isArray(rpcData) ? rpcData.find(Boolean) || null : rpcData;
      } else if (
        rpcError &&
        (rpcError.code === "PGRST202" ||
          rpcError.code === "42883" ||
          String(rpcError.message || "").includes("verify_document_by_code"))
      ) {
        shouldFallbackToTable = true;
      }
    } catch {
      shouldFallbackToTable = !isSupabaseConfigured;
    }
  } else {
    shouldFallbackToTable = true;
  }

  if (!record && shouldFallbackToTable) {
    try {
      const { data, error } = await supabase
        .from("documents")
        .select("id, code, type, status, revision, document_type, document_type_name, variant_name, created_at, updated_at, form_data, legal_data")
        .eq("code", code)
        .maybeSingle();

      if (!error && data) {
        record = data;
      }
    } catch {
      // Fallback local apenas no ambiente offline de desenvolvimento
    }
  }

  if (!record && !isSupabaseConfigured) {
    const localDocs = StorageService.loadDocuments("local-dev-user") || [];
    const matched = localDocs.find((doc) => String(doc?.code || "").trim().toUpperCase() === code);
    if (matched) {
      record = {
        id: matched.id,
        code: matched.code,
        type: matched.type,
        status: matched.status,
        revision: matched.revision || 1,
        document_type: matched.documentType,
        document_type_name: matched.documentTypeName || matched.templateName || null,
        variant_name: matched.variantName || matched.template || null,
        created_at: matched.createdAt || null,
        updated_at: matched.updatedAt || null,
        form_data: matched.formData || null,
        legal_data: matched.legalData || null,
      };
    }
  }

  if (!record) {
    return { found: false, code, reason: "not_found" };
  }

  const rpcHash =
    typeof record.content_hash === "string" && /^[a-f0-9]{64}$/i.test(record.content_hash)
      ? record.content_hash.toLowerCase()
      : null;

  const contentHash =
    rpcHash ||
    (await computeDocumentSha256({
      code: record.code,
      revision: record.revision || 1,
      title: record.document_type_name || "",
      type: record.type || "",
      documentType: record.document_type || null,
      content: record.legal_data || record.form_data || {},
    }));

  const fallbackTypeName =
    record.document_type_name || (record.type === "resume" ? "Currículo Profissional" : "Documento Jurídico");

  return {
    found: true,
    code: record.code,
    status: record.status || "finalizado",
    documentTypeName: fallbackTypeName,
    variantName: record.variant_name || null,
    title: record.title || record.document_type_name || "Documento",
    revision: record.revision || 1,
    issuedAt: record.created_at || null,
    updatedAt: record.updated_at || null,
    contentHash,
  };
}
