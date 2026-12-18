import { validateCpf } from "../../utils/validation";
import { parseDocumentMoney } from "./review";
import { moneyToWordsPtBr, MONEY_TO_EXTENSO_KEYS } from "./numberToWordsPtBr";

function normalizeText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function cleanWhatsAppText(rawText) {
  return String(rawText || "")
    .replace(/\u200e|\u200f|\ufeff/g, "")
    .replace(/^\s*\[\d{1,2}:\d{2}(?::\d{2})?(?:,\s*|\s+)\d{1,2}\/\d{1,2}\/\d{2,4}\]\s*[^:\n]{1,60}:\s*/gm, "")
    .replace(/^\s*\d{1,2}\/\d{1,2}\/\d{2,4}(?:,?\s*\d{1,2}:\d{2})?\s*-\s*[^:\n]{1,60}:\s*/gm, "")
    .replace(/^(?:Mensagem encaminhada|Forwarded|Encaminhada)\s*$/gim, "")
    .replace(/\*([^*\n]+)\*/g, "$1")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function formatCpfDigits(digits) {
  if (!digits || digits.length !== 11) return "";
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

function findFirstExistingKey(byKey, candidates) {
  return candidates.find((k) => byKey.has(k)) || null;
}

function matchSelectOption(options, candidates) {
  if (!Array.isArray(options) || options.length === 0) return null;
  for (const cand of candidates) {
    const normCand = normalizeText(cand);
    const exact = options.find((opt) => normalizeText(opt) === normCand);
    if (exact) return exact;
  }
  for (const cand of candidates) {
    const normCand = normalizeText(cand);
    const partial = options.find((opt) => normalizeText(opt).includes(normCand));
    if (partial) return partial;
  }
  return null;
}

const STOP_NAME_WORDS = new Set([
  "cpf",
  "rg",
  "cnpj",
  "imovel",
  "veiculo",
  "carro",
  "moto",
  "terreno",
  "casa",
  "apartamento",
  "valor",
  "pagamento",
  "avista",
  "vista",
  "pix",
  "rua",
  "avenida",
]);

function trimCapturedName(raw) {
  const words = String(raw || "")
    .replace(/\s+(?:portador|inscrit|residente|domiciliad|com|pelo|no\s+valor|por\s+r\$).*$/i, "")
    .trim()
    .split(/\s+/);
  const kept = [];
  for (const word of words) {
    const norm = normalizeText(word);
    if (STOP_NAME_WORDS.has(norm)) break;
    kept.push(word);
  }
  if (kept.length < 2) return "";
  return kept.join(" ");
}

/**
 * Extrai dados estruturados de conversa de WhatsApp ou resumo colado,
 * mapeando apenas para chaves reais existentes no modelo ativo (`fields`)
 * e sem inventar dados fictícios.
 *
 * @param {string} rawText
 * @param {Array} fields
 * @returns {{ suggestions: Array<{ key: string, label: string, value: string, source: string, warning?: string }>, cleanedText: string }}
 */
export function extractFromWhatsAppText(rawText, fields = []) {
  const cleanedText = cleanWhatsAppText(rawText);
  if (!cleanedText) return { suggestions: [], cleanedText: "" };

  const byKey = new Map((fields || []).map((f) => [f.key, f]));
  const suggestions = [];
  const usedKeys = new Set();

  const pushSuggestion = (key, value, source, warning = null) => {
    if (!key || !value || usedKeys.has(key)) return;
    const fieldDef = byKey.get(key);
    if (!fieldDef) return;
    if (fieldDef.type === "select" && Array.isArray(fieldDef.options)) {
      if (!fieldDef.options.includes(value)) return;
    }
    usedKeys.add(key);
    suggestions.push({
      key,
      label: fieldDef.label || key,
      value: String(value).trim(),
      source: String(source || value).trim(),
      ...(warning ? { warning } : {}),
    });
  };

  const party1NameKey = findFirstExistingKey(byKey, [
    "vendedor_0_nome",
    "vendedor_nome",
    "locador_nome",
    "contratante_nome",
    "outorgante_nome",
    "doador_nome",
    "comodante_nome",
    "permutante1_nome",
    "companheiro1_nome",
    "nome_recebedor",
  ]);
  const party1CpfKey = findFirstExistingKey(byKey, [
    "vendedor_0_cpf",
    "vendedor_cpf",
    "locador_cpf",
    "contratante_cpf",
    "outorgante_cpf",
    "doador_cpf",
    "comodante_cpf",
    "permutante1_cpf",
    "companheiro1_cpf",
    "cpf_recebedor",
  ]);
  const party2NameKey = findFirstExistingKey(byKey, [
    "comprador_0_nome",
    "comprador_nome",
    "locatario_nome",
    "contratado_nome",
    "outorgado_nome",
    "donatario_nome",
    "comodatario_nome",
    "permutante2_nome",
    "companheiro2_nome",
    "nome_pagador",
  ]);
  const party2CpfKey = findFirstExistingKey(byKey, [
    "comprador_0_cpf",
    "comprador_cpf",
    "locatario_cpf",
    "contratado_cpf",
    "outorgado_cpf",
    "donatario_cpf",
    "comodatario_cpf",
    "permutante2_cpf",
    "companheiro2_cpf",
    "cpf_pagador",
  ]);

  // 1. Nomes de Parte 1 e Parte 2 (palavras capitalizadas estritas após papel explícito ou preposição)
  const capWord = "[A-ZÀ-Ú][a-zà-ú]+";
  const capConn = "(?:d[aeo]s?|e)";
  const nameSeq = `(${capWord}(?:\\s+(?:${capConn}\\s+)?${capWord}){1,5})`;
  const party1StrongRe = new RegExp(
    `(?:[Vv]endedor(?:a)?|[Vv]endi(?:\\s+meu|\\s+minha|\\s+o|\\s+a)?|[Ll]ocador(?:a)?|[Cc]ontratante|[Oo]utorgante|[Dd]oador(?:a)?|[Rr]ecebedor(?:a)?)\\s*:?\\s*${nameSeq}`
  );
  const party1FallbackRe = new RegExp(`\\b[Dd]e\\s+${nameSeq}`);
  const party1NameMatch = cleanedText.match(party1StrongRe) || cleanedText.match(party1FallbackRe);
  if (party1NameMatch && party1NameKey) {
    const cleanName = trimCapturedName(party1NameMatch[1]);
    if (cleanName) pushSuggestion(party1NameKey, cleanName, party1NameMatch[0]);
  }

  const party2StrongRe = new RegExp(
    `(?:[Cc]omprador(?:a)?|[Ll]ocat[áa]ri[oa]|[Cc]ontratad[oa]|[Oo]utorgad[oa]|[Dd]onat[áa]ri[oa]|[Pp]agador(?:a)?)\\s*:?\\s*${nameSeq}`
  );
  const party2FallbackRe = new RegExp(`\\b[Pp]ara(?:\\s+[oa])?\\s+${nameSeq}`);
  const party2NameMatch = cleanedText.match(party2StrongRe) || cleanedText.match(party2FallbackRe);
  if (party2NameMatch && party2NameKey) {
    const cleanName = trimCapturedName(party2NameMatch[1]);
    if (cleanName) pushSuggestion(party2NameKey, cleanName, party2NameMatch[0]);
  }

  // 2. Múltiplos CPFs com associação contextual
  const cpfRegex = /\b(\d{3}\.?\d{3}\.?\d{3}-?\d{2})\b/g;
  const allCpfs = [];
  let match;
  while ((match = cpfRegex.exec(cleanedText)) !== null) {
    const digits = match[1].replace(/\D/g, "");
    if (digits.length !== 11) continue;
    const formatted = formatCpfDigits(digits);
    const before = cleanedText.slice(Math.max(0, match.index - 90), match.index).toLowerCase();
    const valid = validateCpf(formatted);
    allCpfs.push({ formatted, raw: match[0], before, valid });
  }

  const unassignedCpfs = [];
  for (const item of allCpfs) {
    const isParty2Context = /(comprador|locat[áa]ri|contratad|outorgad|donat[áa]ri|pagador|\bpara\b)/.test(item.before)
      && !/(vendedor|locador|contratante|outorgante|doador|recebedor)/.test(item.before.slice(-35));
    const isParty1Context = /(vendedor|locador|contratante|outorgante|doador|recebedor|\bvendi\b)/.test(item.before);
    const warning = item.valid ? null : "CPF com dígito verificador inválido — confira antes de emitir.";

    if (isParty2Context && party2CpfKey && !usedKeys.has(party2CpfKey)) {
      pushSuggestion(party2CpfKey, item.formatted, item.raw, warning);
    } else if (isParty1Context && party1CpfKey && !usedKeys.has(party1CpfKey)) {
      pushSuggestion(party1CpfKey, item.formatted, item.raw, warning);
    } else {
      unassignedCpfs.push(item);
    }
  }
  for (const item of unassignedCpfs) {
    const warning = item.valid ? null : "CPF com dígito verificador inválido — confira antes de emitir.";
    if (party1CpfKey && !usedKeys.has(party1CpfKey)) {
      pushSuggestion(party1CpfKey, item.formatted, item.raw, warning);
    } else if (party2CpfKey && !usedKeys.has(party2CpfKey)) {
      pushSuggestion(party2CpfKey, item.formatted, item.raw, warning);
    }
  }

  // 3. Valores monetários e valor por extenso
  const moneyKey = findFirstExistingKey(byKey, [
    "valor_total",
    "valor_aluguel",
    "valor_auto",
    "valor_consul",
    "remuneracao_temp",
    "valor_recibo",
    "valor_aluguel_recibo",
  ]) || (fields || []).find((f) => f.type === "money" || f.type === "monetary")?.key || null;

  let extractedAmount = null;
  let moneySource = "";
  const rsMatch = cleanedText.match(/R\$\s*([\d.]+(?:,\d{2})?)/i);
  if (rsMatch) {
    const parsed = parseDocumentMoney(rsMatch[1]);
    if (parsed !== null && parsed > 0) {
      extractedAmount = parsed;
      moneySource = rsMatch[0];
    }
  } else {
    const milMatch = cleanedText.match(/(\d+(?:[.,]\d+)?)\s*(?:mil(?:\s*reais)?|k)\b/i);
    if (milMatch) {
      const base = Number(milMatch[1].replace(",", "."));
      if (Number.isFinite(base) && base > 0) {
        extractedAmount = base * 1000;
        moneySource = milMatch[0];
      }
    }
  }

  if (extractedAmount !== null && moneyKey) {
    const formattedMoney = extractedAmount.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });
    pushSuggestion(moneyKey, formattedMoney, moneySource);
    const extensoKey = MONEY_TO_EXTENSO_KEYS[moneyKey];
    if (extensoKey && byKey.has(extensoKey)) {
      const words = moneyToWordsPtBr(extractedAmount);
      if (words) pushSuggestion(extensoKey, words, moneySource);
    }
  }

  // 4. Forma de pagamento estrita contra options do <select>
  const paymentKey = findFirstExistingKey(byKey, [
    "forma_pagamento",
    "forma_pgto_auto",
    "forma_pgto_consul",
    "forma_pgto_temp",
    "forma_pgto_recibo",
    "forma_pgto_aluguel",
  ]);
  if (paymentKey) {
    const opts = byKey.get(paymentKey)?.options;
    const candidates = [];
    if (/financiamento/i.test(cleanedText)) candidates.push("Financiamento Bancário");
    if (/sinal/i.test(cleanedText) && /parcela/i.test(cleanedText)) candidates.push("Com Sinal + Parcelas");
    if (/parcelad/i.test(cleanedText)) candidates.push("Parcelado");
    if (/\bpix\b/i.test(cleanedText)) candidates.push("PIX");
    if (/transfer[êe]ncia/i.test(cleanedText)) candidates.push("Transferência Bancária");
    if (/dinheiro/i.test(cleanedText)) candidates.push("Dinheiro");
    if (/cart[ãa]o/i.test(cleanedText)) candidates.push("Cartão");
    if (/boleto/i.test(cleanedText)) candidates.push("Boleto");
    if (/à vista|a vista/i.test(cleanedText)) candidates.push("À vista", "PIX", "Dinheiro");

    const matchedOption = matchSelectOption(opts, candidates);
    if (matchedOption) {
      const src = cleanedText.match(/(?:à vista|a vista|parcelad[oa]|financiamento|sinal|pix|transfer[êe]ncia|dinheiro|cart[ãa]o|boleto)/i);
      pushSuggestion(paymentKey, matchedOption, src?.[0] || matchedOption);
    }
  }

  // 5. CEP (prioriza imóvel/bem se existir, ou parte 1)
  const cepMatch = cleanedText.match(/(?:cep\s*:?\s*)?(\d{5}-\d{3})\b/i)
    || cleanedText.match(/\bcep\s*:?\s*(\d{8})\b/i);
  if (cepMatch) {
    const d = cepMatch[1].replace(/\D/g, "");
    const formattedCep = `${d.slice(0, 5)}-${d.slice(5)}`;
    const cepKey = findFirstExistingKey(byKey, [
      "cep_imovel",
      "vendedor_0_cep",
      "vendedor_cep",
      "locador_cep",
      "contratante_cep",
    ]);
    if (cepKey) pushSuggestion(cepKey, formattedCep, cepMatch[0]);
  }

  // 6. Placa / Objeto / Descrição
  const plateMatch = cleanedText.match(/\b([A-Z]{3}-?\d[A-Z0-9]\d{2})\b/);
  if (plateMatch && byKey.has("placa")) {
    pushSuggestion("placa", plateMatch[1].toUpperCase(), plateMatch[0]);
  }

  const chassiMatch = cleanedText.match(/\b([A-HJ-NPR-Z0-9]{17})\b/);
  if (chassiMatch && byKey.has("chassi")) {
    pushSuggestion("chassi", chassiMatch[1].toUpperCase(), chassiMatch[0]);
  }

  const vehicleMatch = cleanedText.match(/(?:ve[íi]culo|carro|moto(?:cicleta)?|caminh[ãa]o)\s+([^.,\n]+?)(?=\s+(?:pel[oa]|comprador|vendedor|cpf|para|no\s+valor|por\s+)|\s*$)/i);
  if (vehicleMatch && byKey.has("marca_modelo")) {
    pushSuggestion("marca_modelo", vehicleMatch[1].trim(), vehicleMatch[0]);
  }

  const descKey = findFirstExistingKey(byKey, [
    "descricao_imovel_texto",
    "objeto_descricao_auto",
    "objeto_descricao_consul",
    "objeto_descricao_temp",
    "referente_a",
  ]);
  if (descKey) {
    const descMatch = cleanedText.match(/(?:im[óo]vel(?:\s+residencial|\s+comercial)?|apartamento|casa|terreno|servi[çc]o(?:s)?\s+de)\s+([^.,\n]+?)(?=\s+(?:de\s+[A-ZÀ-Ú]|pel[oa]|comprador|vendedor|cpf|no\s+valor|por\s+)|\s*$)/i);
    if (descMatch) {
      pushSuggestion(descKey, descMatch[0].trim(), descMatch[0]);
    }
  }

  return { suggestions, cleanedText };
}
