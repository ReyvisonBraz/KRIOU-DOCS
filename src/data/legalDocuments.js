/**
 * ============================================
 * KRIOU DOCS - Legal Documents Data
 * ============================================
 * Ponto central de exportação de todos os documentos jurídicos.
 * Cada tipo de documento está em seu próprio módulo em src/data/documents/.
 *
 * Para adicionar ou editar um tipo de documento, edite o arquivo correspondente:
 *   src/data/documents/comodato.js
 *   src/data/documents/compra-venda.js
 *   src/data/documents/locacao.js
 *   src/data/documents/procuracao.js
 *   src/data/documents/doacao.js
 *   src/data/documents/recibo.js
 *   src/data/documents/uniao-estavel.js
 *   src/data/documents/autorizacao-viagem.js
 *   src/data/documents/permuta.js
 *   src/data/documents/prestacao-servicos.js
 *
 * Campos e helpers compartilhados estão em:
 *   src/data/documents/_shared.js
 *
 * Motor de limpeza gramatical (pt-BR) está em:
 *   src/utils/textCleanup.js
 */

import compraVenda from "./documents/compra-venda.js";
import locacao from "./documents/locacao.js";
import procuracao from "./documents/procuracao.js";
import doacao from "./documents/doacao.js";
import recibo from "./documents/recibo.js";
import uniaoEstavel from "./documents/uniao-estavel.js";
import autorizacaoViagem from "./documents/autorizacao-viagem.js";
import comodato from "./documents/comodato.js";
import permuta from "./documents/permuta.js";
import prestacaoServicos from "./documents/prestacao-servicos.js";
import { applyPortugueseCleanup } from "../utils/textCleanup.js";
import { derivePartyCpfKey } from "../domain/documents/documentLayout.js";
import { isFieldVisible } from "../domain/documents/fieldVisibility.js";
import { TemplateService } from "../services/TemplateService.js";

// ─── Lista completa de documentos (seeds base) ──────────────────────────────
export const LEGAL_DOCUMENTS = [
  compraVenda,
  locacao,
  procuracao,
  doacao,
  recibo,
  uniaoEstavel,
  autorizacaoViagem,
  comodato,
  permuta,
  prestacaoServicos,
];

// ─── Helpers para acesso fácil (integrados ao TemplateService dinâmico) ─────

/**
 * Busca documento por ID (inclui edições feitas no Painel Administrador)
 */
export const getDocumentById = (id) =>
  TemplateService.getTemplateById(id) || LEGAL_DOCUMENTS.find((doc) => doc.id === id);

/**
 * Retorna os documentos ativos no catálogo.
 * No protótipo inicial, exibe apenas "Compra e Venda" (ou outros ativados no Admin).
 */
export const getAvailableDocuments = () => TemplateService.getActiveTemplates();

/**
 * Retorna todas as seções de um documento para uma variante específica,
 * com a ordem correta: partes → seções da variante → seções gerais.
 */
export const getSectionsForVariant = (docId, variantId) => {
  const doc = getDocumentById(docId);
  if (!doc) return [];

  const variantSections = doc.variantSections?.[variantId] || [];
  const commonSections = [...doc.commonSections];

  const partySections = commonSections.filter(
    (s) =>
      s.id.includes("vendedor") ||
      s.id.includes("comprador") ||
      s.id.includes("locador") ||
      s.id.includes("locatario") ||
      s.id.includes("outorgante") ||
      s.id.includes("outorgado") ||
      s.id.includes("doador") ||
      s.id.includes("donatario") ||
      s.id.includes("recebedor") ||
      s.id.includes("pagador") ||
      s.id.includes("companheiro") ||
      s.id.includes("autorizante") ||
      s.id.includes("menor") ||
      s.id.includes("acompanhante") ||
      s.id.includes("comodante") ||
      s.id.includes("comodatario") ||
      s.id.includes("permutante") ||
      s.id.includes("contratante") ||
      s.id.includes("contratado")
  );
  const otherSections = commonSections.filter((s) => !partySections.includes(s));

  return [...partySections, ...variantSections, ...otherSections];
};

/**
 * Retorna todos os campos (flat) para uma variante específica
 */
export const getAllFieldsForVariant = (docId, variantId) => {
  const sections = getSectionsForVariant(docId, variantId);
  return sections.flatMap((s) => s.fields);
};

/**
 * Retorna os campos obrigatórios para uma variante
 */
export const getRequiredFields = (docId, variantId) => {
  return getAllFieldsForVariant(docId, variantId).filter((f) => f.required);
};

// ─── Utilitários de formatação ───────────────────────────────────────────────

/**
 * Formata uma data ISO (YYYY-MM-DD) para o formato extenso pt-BR.
 * Ex: "2026-04-22" → "22 de abril de 2026"
 * @param {string} dateStr - Data no formato ISO ou já formatada
 * @returns {string} - Data formatada em pt-BR
 */
export const formatDateBR = (dateStr) => {
  if (!dateStr) return dateStr;
  // Verifica se já está no formato extenso
  if (/\d{1,2} de \w+ de \d{4}/.test(dateStr)) return dateStr;
  // Tenta parsear ISO (YYYY-MM-DD)
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return dateStr;
  const [, year, month, day] = match;
  const meses = [
    "janeiro", "fevereiro", "março", "abril", "maio", "junho",
    "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
  ];
  const mesNome = meses[parseInt(month, 10) - 1];
  return `${parseInt(day, 10)} de ${mesNome} de ${year}`;
};

const parseLocalizedMeasure = (value) => {
  if (value === null || value === undefined) return null;
  let normalized = String(value).trim().replace(/[^\d,.-]/g, "");
  if (!normalized) return null;

  if (normalized.includes(",")) {
    normalized = normalized.replace(/\./g, "").replace(",", ".");
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

const formatSquareMeters = (value) =>
  `${value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m²`;

const calculateEstimatedLandArea = (formData) => {
  const front = parseLocalizedMeasure(formData.medida_frente);
  const back = parseLocalizedMeasure(formData.medida_fundo);
  const right = parseLocalizedMeasure(formData.medida_direita);
  const left = parseLocalizedMeasure(formData.medida_esquerda);

  if ([front, back, right, left].some((measure) => measure === null)) return "";
  return formatSquareMeters(((front + back) / 2) * ((right + left) / 2));
};

const normalizeForumLocation = (value) => String(value || "")
  .trim()
  .replace(/^(?:foro\s+da\s+)?comarca\s+de\s+/i, "");

/**
 * Retorna o corpo do documento para uma variante, interpolando os valores do formulário.
 *
 * Sintaxes suportadas nos templates:
 *   {fieldKey}           → obrigatório: mostra [fieldKey] se ausente
 *   {fieldKey?}          → opcional simples: vira \x00 se ausente (limpeza posterior)
 *   {?, texto {field}}   → segmento condicional: remove TUDO se algum field dentro estiver ausente
 *   {caucao_ausente_aviso} → placeholder especial para fallback de garantia locatícia
 *
 * Datas ISO (YYYY-MM-DD) são automaticamente convertidas para extenso pt-BR.
 *
 * O motor de limpeza em src/utils/textCleanup.js remove artefatos gramaticais
 * (palavras órfãs, vírgulas duplas, preposições pendentes, etc.).
 */
export const getDocumentBody = (docId, variantId, formData = {}, disabledFields = {}, templateOverride = null) => {
  const doc = formData?._templateSnapshot?.documentBody ? formData._templateSnapshot : templateOverride?.documentBody ? templateOverride : getDocumentById(docId);
  if (!doc?.documentBody) return null;

  const template = doc.documentBody[variantId];
  if (!template) return null;

  // Verifica se um campo está ausente (desabilitado ou vazio)
  const resolveFieldValue = (key) => {
    // O foro normalmente coincide com a cidade do contrato. O fallback evita
    // pedir a mesma informação duas vezes e preserva documentos antigos.
    if (key === "foro") {
      return normalizeForumLocation(formData.foro || formData.cidade_contrato);
    }
    if (key === "area_terreno_descricao") {
      if (formData.area_terreno) {
        return `área total aproximada de ${formData.area_terreno}`;
      }
      const estimatedArea = calculateEstimatedLandArea(formData);
      return estimatedArea
        ? `área estimada de ${estimatedArea}, calculada a partir das quatro medidas informadas`
        : "";
    }
    return formData[key];
  };

  const isAbsent = (key) => {
    const value = resolveFieldValue(key);
    return disabledFields[key] || !value || String(value).trim() === "";
  };

  /**
   * Formata o valor de um campo antes de inserir no template.
   * Datas ISO são convertidas para pt-BR extenso.
   */
  const formatFieldValue = (key, value) => {
    value = resolveFieldValue(key) || value;
    if (!value) return value;
    // Campos de data: formata para extenso pt-BR
    const str = String(value);
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return formatDateBR(str);
    return str;
  };

  /**
   * Interpola o texto e limpa artefatos gramaticais.
   * Opera em 6 passos para garantir ordem correta de substituição.
   */
  const interpolateAdaptive = (text) => {
    // Helper: finds the matching closing brace for an opening brace at the given position.
    // Supports arbitrary nesting (even inner {?any}/{?,} blocks inside outer ones).
    const findMatchingBrace = (str, openPos) => {
      let depth = 0;
      for (let i = openPos; i < str.length; i++) {
        if (str[i] === "{") depth++;
        else if (str[i] === "}") {
          depth--;
          if (depth === 0) return i;
        }
      }
      return -1;
    };

    // ── Passo especial: placeholder de aviso de garantia ausente ──────────
    let result = text.replace(/\{caucao_ausente_aviso\}/g, () => {
      const caucaoPreenchida = !isAbsent("valor_caucao");
      if (caucaoPreenchida) return "";
      return "As partes acordam, de forma expressa e consensual, que não será exigida qualquer modalidade de garantia locatícia (caução, fiança, seguro de fiança ou cessão fiduciária), ficando o contrato desprovido de garantia, nos termos do artigo 37 da Lei 8.245/91.";
    });

    // ── Passo 0: segmentos "qualquer campo" {?any, ...} ──────────────────
    // Uses balanced brace counting to support nested {?,} / {?any,} blocks.
    let scanPos = 0;
    while ((scanPos = result.lastIndexOf("{?any,")) !== -1) {
      // Processa do bloco mais interno para o mais externo. Caso contrário,
      // o bloco pai consumiria os campos opcionais do filho antes de ele
      // decidir se deve permanecer no texto.
      const openBrace = scanPos;
      const closeBrace = findMatchingBrace(result, openBrace);
      if (closeBrace === -1) break;

      const segmentStart = openBrace + 6; // after "{?any,"
      const segment = result.substring(segmentStart, closeBrace);

      const keys = [];
      segment.replace(/\{(\w+)\??\}/g, (_, k) => keys.push(k));

      if (keys.length === 0 || keys.every(isAbsent)) {
        result = result.substring(0, openBrace) + result.substring(closeBrace + 1);
        continue;
      }

      // Dentro de um bloco "qualquer campo", ausências nunca podem virar
      // placeholders técnicos. Campos obrigatórios presentes são preservados
      // para que blocos condicionais internos ainda possam processá-los.
      const interpolated = segment.replace(/\{(\w+)(\?)?\}/g, (match, k, optional) => {
        if (isAbsent(k)) return "\x00";
        return optional ? (formatFieldValue(k, formData[k]) || "") : match;
      });

      result = result.substring(0, openBrace) + interpolated + result.substring(closeBrace + 1);
    }

    // ── Passo 1: segmentos condicionais {?, ...{field}...} ───────────────
    scanPos = 0;
    while ((scanPos = result.indexOf("{?,", scanPos)) !== -1) {
      // Skip {?any (already handled in Passo 0)
      if (result.substring(scanPos, scanPos + 5) === "{?any") { scanPos += 5; continue; }
      // Must be followed by whitespace to be a conditional block
      if (!/\s/.test(result[scanPos + 3] || "")) { scanPos += 3; continue; }

      const openBrace = scanPos;
      const closeBrace = findMatchingBrace(result, openBrace);
      if (closeBrace === -1) { scanPos += 3; continue; }

      const segmentStart = openBrace + 3; // after "{?,"
      const segment = result.substring(segmentStart, closeBrace);

      const keys = [];
      segment.replace(/\{(\w+)\}/g, (_, k) => keys.push(k));

      if (keys.length === 0 || keys.some(isAbsent)) {
        result = result.substring(0, openBrace) + result.substring(closeBrace + 1);
        continue;
      }

      const interpolated = segment.replace(/\{(\w+)\}/g, (_, k) =>
        formatFieldValue(k, formData[k]) || ""
      );

      result = result.substring(0, openBrace) + interpolated + result.substring(closeBrace + 1);
      scanPos = openBrace;
    }

    // ── Passo 2: campos opcionais simples {fieldKey?} ─────────────────────
    result = result.replace(/\{(\w+)\?\}/g, (_, key) => {
      if (isAbsent(key)) return "\x00";
      return formatFieldValue(key, formData[key]);
    });

    // ── Passo 3: campos obrigatórios {fieldKey} ───────────────────────────
    result = result.replace(/\{(\w+)\}/g, (_, key) =>
      formatFieldValue(key, formData[key]) || `[${key}]`
    );

    // ── Passo 4: limpeza gramatical ───────────────────────────────────────
    result = applyPortugueseCleanup(result);

    return result;
  };

  return template.map((block) => {
    switch (block.type) {
      case "title":
      case "paragraph":
      case "closing":
      case "date":
        return { ...block, text: interpolateAdaptive(block.text) };

      case "clause": {
        const interpolatedText = block.text
          ? interpolateAdaptive(block.text)
          : undefined;
        const interpolatedParagraphs = block.paragraphs
          ? block.paragraphs
              .map(interpolateAdaptive)
              // Remove parágrafos que ficaram completamente vazios após interpolação
              .filter((p) => p.trim() !== "")
          : undefined;

        // Se a cláusula ficou sem nenhum conteúdo após interpolação,
        // descarta o bloco inteiro para não renderizar um título órfão.
        const hasContent =
          (interpolatedText && interpolatedText.trim() !== "") ||
          (interpolatedParagraphs && interpolatedParagraphs.length > 0);

        if (!hasContent) return null;

        return {
          ...block,
          text: interpolatedText,
          paragraphs: interpolatedParagraphs,
        };
      }

      case "signatures":
        return {
          ...block,
          parties: block.parties
            .map((p) => {
              const candidateKeys = [
                ...(p.cpfKey ? [p.cpfKey] : []),
                ...derivePartyCpfKey(p.fieldKey),
              ];
              const resolvedCpfKey = candidateKeys.find(
                (key) => !disabledFields[key] && formData[key] && String(formData[key]).trim() !== "",
              );
              const resolvedCpf = resolvedCpfKey ? String(formData[resolvedCpfKey]).trim() : (p.cpf || "");
              return {
                ...p,
                name: formData[p.fieldKey] || (p.optional ? null : "[Nome não informado]"),
                cpf: resolvedCpf,
              };
            })
            .filter((p) => p.name !== null),
        };

      default:
        return block;
    }
  }).filter(Boolean); // Remove blocos nulos (cláusulas sem conteúdo)
};

/**
 * Valida os campos preenchidos de um documento
 */
export const validateFields = (docId, variantId, formData, disabledFields = {}) => {
  const snapshot = formData._templateSnapshot;
  const required = snapshot ? [...(snapshot.commonSections || []),...(snapshot.variantSections?.[variantId] || [])].flatMap(section=>section.fields || []).filter(field=>field.required) : getRequiredFields(docId, variantId);
  const errors = {};

  required.forEach((f) => {
    if (disabledFields[f.key]) return; // campo desabilitado, não valida
    if (!isFieldVisible(f, formData)) return; // campo oculto por regra showIf
    const value = formData[f.key];
    if (!value || (typeof value === "string" && value.trim() === "")) {
      errors[f.key] = `${f.label} é obrigatório`;
    }
  });

  return { valid: Object.keys(errors).length === 0, errors };
};
