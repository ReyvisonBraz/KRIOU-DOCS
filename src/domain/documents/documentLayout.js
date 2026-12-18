/**
 * Motor puro de layout e empacotamento de assinaturas para documentos jurídicos.
 * Compartilhado entre PDF (jsPDF), Word (.docx) e Canvas A4 (Web/Mobile).
 */

export const derivePartyCpfKey = (fieldKey) => {
  if (typeof fieldKey !== "string" || !fieldKey.trim()) return [];
  const key = fieldKey.trim();
  if (key.endsWith("_nome")) {
    return [
      key.replace(/_nome$/, "_cpf"),
      key.replace(/_nome$/, "_cpf_cnpj"),
    ];
  }
  if (key.startsWith("nome_")) {
    return [key.replace(/^nome_/, "cpf_")];
  }
  return [];
};

export const resolveSignaturePartyGroup = (party) => {
  const fieldKey = String(party?.fieldKey || "").trim();
  const fieldMatch = fieldKey.match(/^([a-zA-Z]+?)(?:_\d+|\d+)?_nome$/);
  if (fieldMatch?.[1]) {
    return fieldMatch[1].toLowerCase();
  }

  const normalizedRole = String(party?.role || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .replace(/\d+/g, "")
    .replace(/[^a-z\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return normalizedRole || "parte";
};

const packSequentialRows = (signers) => {
  const rows = [];
  let buffer = [];

  const flushPairBuffer = () => {
    if (buffer.length === 1) {
      rows.push({ columns: 1, centered: true, items: [buffer[0]] });
    } else if (buffer.length === 2) {
      rows.push({ columns: 2, centered: false, items: [buffer[0], buffer[1]] });
    }
    buffer = [];
  };

  for (const signer of signers) {
    if (signer.isAtRequest) {
      flushPairBuffer();
      rows.push({ columns: 1, centered: true, items: [signer] });
      continue;
    }
    buffer.push(signer);
    if (buffer.length === 2) {
      flushPairBuffer();
    }
  }
  flushPairBuffer();
  return rows;
};

export const planSignatureRows = (parties = [], { layoutMode = "standard", signatureAtRequest = null } = {}) => {
  const safeParties = Array.isArray(parties) ? parties.filter(Boolean) : [];
  if (safeParties.length === 0) return [];

  const signers = safeParties.map((party, index) => {
    const isAtRequest = Boolean(
      signatureAtRequest
      && signatureAtRequest.enabled !== false
      && signatureAtRequest.partyName === party.name
      && signatureAtRequest.partyRole === party.role
    );
    const reason = signatureAtRequest?.reason || "não poder assinar";

    return {
      index,
      name: party.name || "",
      role: party.role || "",
      cpf: party.cpf || "",
      fieldKey: party.fieldKey || "",
      group: resolveSignaturePartyGroup(party),
      isAtRequest,
      displayName: isAtRequest ? (signatureAtRequest?.signerName || "") : (party.name || ""),
      displayRole: isAtRequest ? "ASSINANTE A ROGO" : (party.role || ""),
      displayCpf: isAtRequest ? (signatureAtRequest?.signerCpf || "") : (party.cpf || ""),
      assistedText: isAtRequest
        ? `A rogo de ${party.name} (${party.role}), que declarou ${reason}.`
        : "",
    };
  });

  if (layoutMode === "large") {
    return signers.map((signer) => ({
      columns: 1,
      centered: true,
      items: [signer],
    }));
  }

  if (signers.length === 1) {
    return [{ columns: 1, centered: true, items: [signers[0]] }];
  }

  if (signers.length === 2) {
    if (signers.some((signer) => signer.isAtRequest)) {
      return signers.map((signer) => ({
        columns: 1,
        centered: true,
        items: [signer],
      }));
    }
    return [{ columns: 2, centered: false, items: [signers[0], signers[1]] }];
  }

  // Para 3 ou mais assinantes, preserva grupos contíguos (ex.: 2 vendedores + 1 comprador)
  // quando existir ao menos um grupo com 2 ou mais pessoas.
  const runs = [];
  for (const signer of signers) {
    const lastRun = runs[runs.length - 1];
    if (lastRun && lastRun.group === signer.group) {
      lastRun.items.push(signer);
    } else {
      runs.push({ group: signer.group, items: [signer] });
    }
  }

  const hasMultiMemberGroup = runs.some((run) => run.items.length >= 2);
  if (!hasMultiMemberGroup) {
    return packSequentialRows(signers);
  }

  return runs.flatMap((run) => packSequentialRows(run.items));
};

export const PDF_DENSITY_PROFILES = {
  comfortable: {
    name: "comfortable",
    marginX: 18,
    marginTop: 15,
    marginBottom: 15,
    bodySize: 10.6,
    lineHeight: 4.8,
    clauseGap: 3.2,
    paragraphGap: 2.0,
    sigClearance: 13,
    sigRowGap: 5.5,
    headerScale: 1,
  },
  balanced: {
    name: "balanced",
    marginX: 16,
    marginTop: 13.5,
    marginBottom: 14,
    bodySize: 10.0,
    lineHeight: 4.35,
    clauseGap: 2.5,
    paragraphGap: 1.6,
    sigClearance: 11.5,
    sigRowGap: 4.5,
    headerScale: 0.92,
  },
  compact: {
    name: "compact",
    marginX: 14.5,
    marginTop: 12,
    marginBottom: 13,
    bodySize: 9.5,
    lineHeight: 4.05,
    clauseGap: 2.0,
    paragraphGap: 1.25,
    sigClearance: 10.5,
    sigRowGap: 4.0,
    headerScale: 0.85,
  },
};

export const countDocumentCharacters = (blocks = []) => {
  let chars = 0;
  for (const block of blocks || []) {
    if (!block) continue;
    if (block.text) chars += String(block.text).length;
    if (block.title) chars += String(block.title).length;
    if (Array.isArray(block.paragraphs)) {
      for (const p of block.paragraphs) {
        if (p) chars += String(p).length;
      }
    }
  }
  return chars;
};

export const choosePdfDensityProfile = (
  blocks = [],
  { partyCount = 2, hasWitnesses = false, signatureLayout = "standard", hasAtRequest = false } = {},
) => {
  const chars = countDocumentCharacters(blocks);
  if (chars < 2600 && partyCount <= 2 && !hasAtRequest && signatureLayout !== "large") {
    return "comfortable";
  }

  const effectiveChars = chars
    + Math.max(0, partyCount - 2) * 180
    + (signatureLayout === "large" ? 260 : 0)
    + (hasWitnesses ? 140 : 0)
    + (hasAtRequest ? 200 : 0);

  return effectiveChars < 4600 ? "balanced" : "compact";
};

export const estimateCanvasSummary = (
  blocks = [],
  { signatureRows = [], hasWitnesses = false, hasLegislation = false } = {},
) => {
  const safeBlocks = Array.isArray(blocks) ? blocks.filter(Boolean) : [];
  let totalMm = 28; // Cabeçalho + margem de respiro inicial
  if (hasLegislation) totalMm += 16;

  let clauseCount = 0;
  let partyCount = 0;
  let witnessesPresent = hasWitnesses;

  for (const block of safeBlocks) {
    if (block.type === "title") {
      totalMm += 18;
    } else if (block.type === "paragraph") {
      const len = String(block.text || "").length;
      totalMm += Math.max(10, Math.ceil(len / 86) * 4.7 + 4);
    } else if (block.type === "clause") {
      clauseCount += 1;
      const mainLen = String(block.text || "").length;
      totalMm += 10 + (mainLen ? Math.ceil(mainLen / 86) * 4.5 + 3 : 0);
      for (const p of block.paragraphs || []) {
        const pLen = String(p || "").length;
        if (pLen > 0) totalMm += Math.ceil(pLen / 82) * 4.5 + 2.5;
      }
      totalMm += 3;
    } else if (block.type === "closing") {
      const len = String(block.text || "").length;
      totalMm += Math.ceil(len / 86) * 4.7 + 7;
    } else if (block.type === "date") {
      totalMm += 11;
    } else if (block.type === "signatures") {
      const parties = Array.isArray(block.parties) ? block.parties : [];
      partyCount += parties.length;
      const rowCount = signatureRows.length > 0
        ? signatureRows.length
        : Math.max(1, Math.ceil(parties.length / 2));
      totalMm += 12 + rowCount * 26;
    } else if (block.type === "witnesses") {
      witnessesPresent = true;
      totalMm += 26;
    }
  }

  if (witnessesPresent && !safeBlocks.some((b) => b.type === "witnesses")) {
    totalMm += 26;
  }
  totalMm += 22; // Uso do cartório

  const estimatedPages = Math.max(1, Math.ceil(totalMm / 252));

  return {
    estimatedPages,
    partyCount,
    signatureRowCount: signatureRows.length,
    clauseCount,
  };
};
