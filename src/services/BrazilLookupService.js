const cepCache = new Map();
const cnpjCache = new Map();

async function fetchJsonWithTimeout(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function normalizeCepPayload(rawDigits, payload) {
  if (!payload || payload.erro) return null;
  const logradouro = String(payload.logradouro || payload.street || "").trim();
  const bairro = String(payload.bairro || payload.neighborhood || "").trim();
  const cidade = String(payload.localidade || payload.city || "").trim();
  const uf = String(payload.uf || payload.state || "").trim().toUpperCase();
  if (!cidade && !logradouro) return null;

  const formattedCep = `${rawDigits.slice(0, 5)}-${rawDigits.slice(5)}`;
  const cidadeUf = [cidade, uf].filter(Boolean).join(", ");
  const enderecoParts = [logradouro, bairro].filter(Boolean);
  const enderecoBase = enderecoParts.join(", ");

  return {
    cep: formattedCep,
    logradouro,
    bairro,
    cidade,
    uf,
    cidadeUf,
    enderecoBase,
  };
}

/**
 * Consulta endereço por CEP com cache de sessão e fallback automático ViaCEP → BrasilAPI v2.
 * @param {string} rawCep
 * @returns {Promise<null | { cep: string, logradouro: string, bairro: string, cidade: string, uf: string, cidadeUf: string, enderecoBase: string }>}
 */
export async function lookupCep(rawCep) {
  const digits = String(rawCep || "").replace(/\D/g, "");
  if (digits.length !== 8) return null;
  if (cepCache.has(digits)) return cepCache.get(digits);

  const viaCepRaw = await fetchJsonWithTimeout(`https://viacep.com.br/ws/${digits}/json/`, 3000);
  const viaCepNormalized = normalizeCepPayload(digits, viaCepRaw);
  if (viaCepNormalized) {
    cepCache.set(digits, viaCepNormalized);
    return viaCepNormalized;
  }

  const brasilApiRaw = await fetchJsonWithTimeout(`https://brasilapi.com.br/api/cep/v2/${digits}`, 4000);
  const brasilApiNormalized = normalizeCepPayload(digits, brasilApiRaw);
  if (brasilApiNormalized) {
    cepCache.set(digits, brasilApiNormalized);
    return brasilApiNormalized;
  }

  return null;
}

export function clearCepLookupCache() {
  cepCache.clear();
}

function formatCnpjString(digits) {
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
}

/**
 * Consulta dados cadastrais de CNPJ na BrasilAPI v1 com cache de sessão.
 * @param {string} rawCnpj
 */
export async function lookupCnpj(rawCnpj) {
  const digits = String(rawCnpj || "").replace(/\D/g, "");
  if (digits.length !== 14) return null;
  if (cnpjCache.has(digits)) return cnpjCache.get(digits);

  const payload = await fetchJsonWithTimeout(`https://brasilapi.com.br/api/cnpj/v1/${digits}`, 4000);
  if (!payload || !payload.razao_social) return null;

  const situacaoRaw = String(payload.descricao_situacao_cadastral || payload.situacao_cadastral || "").trim();
  const ativa = situacaoRaw ? situacaoRaw.toUpperCase() === "ATIVA" : true;
  const logradouro = [payload.descricao_tipo_de_logradouro, payload.logradouro].filter(Boolean).join(" ").trim();
  const numero = String(payload.numero || "").trim();
  const bairro = String(payload.bairro || "").trim();
  const cidade = String(payload.municipio || "").trim();
  const uf = String(payload.uf || "").trim().toUpperCase();
  const cidadeUf = [cidade, uf].filter(Boolean).join(", ");
  const enderecoBase = [logradouro && numero ? `${logradouro}, ${numero}` : logradouro, bairro].filter(Boolean).join(", ");

  const normalized = {
    cnpj: formatCnpjString(digits),
    razaoSocial: String(payload.razao_social || "").trim(),
    nomeFantasia: String(payload.nome_fantasia || "").trim(),
    situacaoCadastral: situacaoRaw || "ATIVA",
    ativa,
    logradouro,
    numero,
    bairro,
    cidade,
    uf,
    cidadeUf,
    enderecoBase,
    cep: String(payload.cep || "").trim(),
    telefone: String(payload.ddd_telefone_1 || "").trim(),
    email: String(payload.email || "").trim(),
  };

  cnpjCache.set(digits, normalized);
  return normalized;
}

export function clearCnpjLookupCache() {
  cnpjCache.clear();
}
