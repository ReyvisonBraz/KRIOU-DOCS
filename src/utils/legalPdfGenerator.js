/**
 * ============================================
 * KRIOU DOCS — Legal PDF Generator
 * ============================================
 * Gera documentos jurídicos em PDF com design
 * editorial cartorial, paginação inteligente
 * e auto-ajuste para qualquer quantidade de partes.
 *
 * Recursos:
 * - Paleta executiva: verde floresta + dourado + grafite
 * - Cabeçalho arquitetural limpo + QR Code sem sobreposição
 * - Cabeçalho corrido nas páginas 2+ e rodapé consistente
 * - Prevenção de títulos/cláusulas/assinaturas órfãs
 * - Assinaturas auto-ajustáveis (1+1, 2+1, 1+2, 2+2, 3+3, a rogo, grande)
 * - Densidade adaptativa anti-órfã em múltiplas passadas
 *
 * @module utils/legalPdfGenerator
 */

import { jsPDF } from "jspdf";
import { getDocumentBody } from "../data/legalDocuments";
import {
  PDF_DENSITY_PROFILES,
  choosePdfDensityProfile,
  planSignatureRows,
} from "../domain/documents/documentLayout";
import { drawQRCode } from "./qrHelper";

// ─── Geometria A4 ─────────────────────────────────────────────────────────────
const PAGE_W = 210;
const PAGE_H = 297;

// ─── Tipografia ───────────────────────────────────────────────────────────────
const FONT_SERIF = "times";
const FONT_SANS = "helvetica";

// ─── Paleta Executiva Jurídica ────────────────────────────────────────────────
const C_FOREST = [25, 58, 48];
const C_GOLD = [156, 122, 56];
const C_GOLD_DARK = [125, 95, 38];
const C_GOLD_LIGHT = [226, 214, 186];
const C_INK = [24, 30, 36];
const C_BODY = [42, 48, 56];
const C_SUBTLE = [96, 104, 112];
const C_MUTED = [128, 134, 142];
const C_DIVIDER = [222, 218, 208];
const C_SOFT_PAPER = [249, 248, 245];
const C_BADGE_BG = [245, 242, 234];

// ─── Sanitização & alinhamento ────────────────────────────────────────────────

const normalizePdfText = (value) => String(value ?? "")
  .replace(/\r\n/g, "\n")
  .replace(/\u00a0/g, " ")
  .replace(/[\u200b-\u200d\ufeff]/g, "")
  .replace(/[“”]/g, "\"")
  .replace(/[‘’]/g, "'")
  .replace(/[–—]/g, " - ")
  .replace(/\u2022/g, "-")
  .replace(/[ \t]+\n/g, "\n")
  .replace(/\n[ \t]+/g, "\n")
  .replace(/[ \t]{2,}/g, " ");

export const resolvePdfLineAlignment = (requestedAlignment, line, lineIndex, lineCount) => {
  if (requestedAlignment !== "justify") return requestedAlignment;
  const isWrappedLine = lineIndex < lineCount - 1;
  return isWrappedLine && /\s/.test(line) ? "justify" : "left";
};

const parseFormattedSegments = (line) => {
  const regex = /(\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|\*[^*]+\*|__[^_]+__|<b>[\s\S]*?<\/b>|<i>[\s\S]*?<\/i>|<u>[\s\S]*?<\/u>)/gi;
  const parts = String(line || "").split(regex).filter(Boolean);
  return parts.map((part) => {
    if (part.startsWith("***") && part.endsWith("***") && part.length > 6) {
      return { text: part.slice(3, -3), style: "bolditalic" };
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return { text: part.slice(2, -2), style: "bold" };
    }
    if (/^<b>[\s\S]*<\/b>$/i.test(part)) {
      return { text: part.slice(3, -4), style: "bold" };
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return { text: part.slice(1, -1), style: "italic" };
    }
    if (/^<i>[\s\S]*<\/i>$/i.test(part)) {
      return { text: part.slice(3, -4), style: "italic" };
    }
    if (part.startsWith("__") && part.endsWith("__") && part.length > 4) {
      return { text: part.slice(2, -2), style: "normal", underline: true };
    }
    if (/^<u>[\s\S]*<\/u>$/i.test(part)) {
      return { text: part.slice(3, -4), style: "normal", underline: true };
    }
    return { text: part, style: "normal" };
  });
};

const stripFormattingMarkers = (value) =>
  String(value || "")
    .replace(/\*\*\*([^*]+)\*\*\*/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/<\/?(b|i|u)>/gi, "");

const hasRichFormatting = (value) =>
  /(\*\*[^*]+\*\*|\*[^*]+\*|__[^_]+__|<(b|i|u)>)/i.test(String(value || ""));

// ─── Controle de página & contexto ───────────────────────────────────────────

const newPage = (ctx) => {
  ctx.doc.addPage();
  ctx.page += 1;
  // Páginas 2+ reservam 7mm no topo para o cabeçalho corrido discreto.
  ctx.y = ctx.profile.marginTop + 7;
};

const ensureSpace = (ctx, needed) => {
  if (ctx.y + (needed || 8) > ctx.contentBottom) {
    newPage(ctx);
    return true;
  }
  return false;
};

const measureRichWrappedLines = (doc, rawSegment, size, maxWidth, font, baseStyle) => {
  const segments = parseFormattedSegments(rawSegment);
  const words = [];

  segments.forEach((seg) => {
    const resolvedStyle = seg.style === "normal" ? baseStyle : seg.style;
    const tokens = seg.text.split(/(\s+)/);
    tokens.forEach((tok) => {
      if (!tok) return;
      if (/^\s+$/.test(tok)) {
        words.push({ text: " ", style: resolvedStyle, underline: false, isSpace: true });
        return;
      }
      doc.setFont(font, resolvedStyle);
      doc.setFontSize(size);
      if (doc.getTextWidth(tok) > maxWidth) {
        const chunks = doc.splitTextToSize(tok, maxWidth);
        chunks.forEach((chunk) => {
          words.push({ text: chunk, style: resolvedStyle, underline: Boolean(seg.underline), isSpace: false });
        });
      } else {
        words.push({ text: tok, style: resolvedStyle, underline: Boolean(seg.underline), isSpace: false });
      }
    });
  });

  const lines = [];
  let currentLine = [];
  let currentW = 0;

  words.forEach((w) => {
    doc.setFont(font, w.style);
    doc.setFontSize(size);
    const wWidth = doc.getTextWidth(w.text);
    if (currentLine.length > 0 && !w.isSpace && currentW + wWidth > maxWidth) {
      while (currentLine.length > 0 && currentLine[currentLine.length - 1].isSpace) {
        const popped = currentLine.pop();
        doc.setFont(font, popped.style);
        doc.setFontSize(size);
        currentW -= doc.getTextWidth(popped.text);
      }
      lines.push(currentLine);
      currentLine = [w];
      currentW = wWidth;
    } else {
      if (currentLine.length === 0 && w.isSpace) return;
      currentLine.push(w);
      currentW += wWidth;
    }
  });

  while (currentLine.length > 0 && currentLine[currentLine.length - 1].isSpace) {
    currentLine.pop();
  }
  if (currentLine.length > 0) lines.push(currentLine);
  return lines;
};

const estimateSegmentLineCount = (ctx, segmentText, size, { indent = 0, font = FONT_SERIF, style = "normal" } = {}) => {
  const maxWidth = ctx.cw - indent;
  if (hasRichFormatting(segmentText)) {
    return measureRichWrappedLines(ctx.doc, segmentText, size, maxWidth, font, style).length;
  }
  ctx.doc.setFont(font, style);
  ctx.doc.setFontSize(size);
  return ctx.doc.splitTextToSize(stripFormattingMarkers(segmentText), maxWidth).length;
};

const estimateTextBlockHeight = (ctx, text, size, { indent = 0, font = FONT_SERIF, style = "normal", leading } = {}) => {
  const cleanText = normalizePdfText(text);
  if (!cleanText.trim()) return 0;
  const lineH = leading ?? ctx.profile.lineHeight;
  const hardParagraphs = cleanText.split(/\n{2,}/);
  let totalH = 0;

  hardParagraphs.forEach((paragraph, paragraphIndex) => {
    const forcedLines = paragraph.split("\n");
    forcedLines.forEach((segment, segmentIndex) => {
      const segmentText = segment.trim();
      if (!segmentText) {
        totalH += lineH * 0.65;
        return;
      }
      const lineCount = estimateSegmentLineCount(ctx, segmentText, size, { indent, font, style });
      totalH += lineCount * lineH;
      if (segmentIndex < forcedLines.length - 1) totalH += lineH * 0.3;
    });
    if (paragraphIndex < hardParagraphs.length - 1) totalH += lineH * 0.65;
  });

  return totalH;
};

const renderRichWrappedParagraph = (
  ctx,
  rawSegment,
  size,
  { indent = 0, align = "justify", font = FONT_SERIF, baseStyle = "normal", color = C_BODY, leading } = {},
) => {
  const doc = ctx.doc;
  const lineH = leading ?? ctx.profile.lineHeight;
  const maxWidth = ctx.cw - indent;
  const lines = measureRichWrappedLines(doc, rawSegment, size, maxWidth, font, baseStyle);

  lines.forEach((lineTokens, lineIdx) => {
    ensureSpace(ctx, lineH + 0.5);
    const isLast = lineIdx === lines.length - 1;
    let totalW = 0;
    let spaceCount = 0;
    lineTokens.forEach((tok) => {
      doc.setFont(font, tok.style);
      doc.setFontSize(size);
      totalW += doc.getTextWidth(tok.text);
      if (tok.isSpace) spaceCount += 1;
    });

    const extraSpace = align === "justify" && !isLast && spaceCount > 0 && maxWidth - totalW < maxWidth * 0.32
      ? (maxWidth - totalW) / spaceCount
      : 0;

    let cursorX = ctx.ml + indent;
    lineTokens.forEach((tok) => {
      doc.setFont(font, tok.style);
      doc.setFontSize(size);
      doc.setTextColor(...color);
      if (!tok.isSpace) {
        doc.text(tok.text, cursorX, ctx.y);
      }
      const tw = doc.getTextWidth(tok.text);
      if (tok.underline && !tok.isSpace) {
        doc.setDrawColor(...color);
        doc.setLineWidth(0.18);
        doc.line(cursorX, ctx.y + 0.65, cursorX + tw, ctx.y + 0.65);
      }
      cursorX += tw + (tok.isSpace ? extraSpace : 0);
    });
    ctx.y += lineH;
  });
};

const renderTextBlock = (
  ctx,
  text,
  size,
  { indent = 0, align = "justify", font = FONT_SERIF, style = "normal", color = C_BODY, leading } = {},
) => {
  const doc = ctx.doc;
  const cleanText = normalizePdfText(text);
  if (!cleanText.trim()) return;
  const lineH = leading ?? ctx.profile.lineHeight;
  const maxWidth = ctx.cw - indent;
  const x = align === "center" ? PAGE_W / 2 : align === "right" ? PAGE_W - ctx.mr : ctx.ml + indent;
  const hardParagraphs = cleanText.split(/\n{2,}/);

  hardParagraphs.forEach((paragraph, paragraphIndex) => {
    const forcedLines = paragraph.split("\n");
    forcedLines.forEach((segment, segmentIndex) => {
      const segmentText = segment.trim();
      if (!segmentText) {
        ctx.y += lineH * 0.65;
        return;
      }

      if (hasRichFormatting(segmentText) && align !== "center" && align !== "right") {
        const lineCount = estimateSegmentLineCount(ctx, segmentText, size, { indent, font, style });
        if (lineCount >= 2 && ctx.y + lineH * 2 > ctx.contentBottom) {
          newPage(ctx);
        }
        renderRichWrappedParagraph(ctx, segmentText, size, { indent, align, font, baseStyle: style, color, leading: lineH });
      } else {
        const plainSegment = stripFormattingMarkers(segmentText);
        doc.setFont(font, style);
        doc.setFontSize(size);
        doc.setTextColor(...color);
        const lines = doc.splitTextToSize(plainSegment, maxWidth);
        if (lines.length >= 2 && ctx.y + lineH * 2 > ctx.contentBottom) {
          newPage(ctx);
        }
        lines.forEach((line, lineIndex) => {
          ensureSpace(ctx, lineH + 0.5);
          doc.setFont(font, style);
          doc.setFontSize(size);
          doc.setTextColor(...color);
          const lineAlign = resolvePdfLineAlignment(align, line, lineIndex, lines.length);
          doc.text(line, x, ctx.y, { align: lineAlign, maxWidth });
          ctx.y += lineH;
        });
      }

      if (segmentIndex < forcedLines.length - 1) ctx.y += lineH * 0.3;
    });

    if (paragraphIndex < hardParagraphs.length - 1) ctx.y += lineH * 0.65;
  });
};

// ─── Cabeçalho arquitetural (Página 1) ───────────────────────────────────────

const drawHeader = (ctx, title, validationURL) => {
  const { doc, ml, cw, profile } = ctx;
  const safeTitle = normalizePdfText(title || "Documento Juridico").toUpperCase();
  const hasQr = Boolean(validationURL);
  const qrBoxSize = 18;
  const titleMaxW = hasQr ? cw - qrBoxSize - 10 : cw;
  const topY = profile.marginTop;

  // Dupla faixa arquitetural superior (Verde Floresta + Dourado)
  doc.setFillColor(...C_FOREST);
  doc.rect(ml, topY, cw, 2.2, "F");
  doc.setFillColor(...C_GOLD);
  doc.rect(ml, topY + 2.6, cw, 0.7, "F");

  // Eyebrow institucional
  const eyebrowY = topY + 7.5;
  doc.setFont(FONT_SANS, "bold");
  doc.setFontSize(7.2);
  doc.setTextColor(...C_GOLD_DARK);
  doc.text("INSTRUMENTO PARTICULAR  |  KRIOU DOCS", ml, eyebrowY);

  // Código discreto no canto superior direito (ou acima/lado do QR)
  const codeLabel = ctx.docCode ? `CODIGO: ${ctx.docCode}` : "PREVIA";
  doc.setFont(FONT_SANS, "bold");
  doc.setFontSize(6.8);
  const badgeW = Math.min(doc.getTextWidth(codeLabel) + 7, hasQr ? cw - qrBoxSize - 68 : cw * 0.45);
  const badgeX = hasQr ? PAGE_W - ctx.mr - qrBoxSize - 6 - badgeW : PAGE_W - ctx.mr - badgeW;
  doc.setFillColor(...C_BADGE_BG);
  doc.setDrawColor(...C_GOLD_LIGHT);
  doc.setLineWidth(0.2);
  doc.roundedRect(badgeX, eyebrowY - 3.6, badgeW, 5.1, 1, 1, "FD");
  doc.setTextColor(...C_FOREST);
  doc.text(codeLabel, badgeX + badgeW / 2, eyebrowY - 0.1, { align: "center", maxWidth: badgeW - 3 });

  // QR discreto no canto superior direito, alinhado abaixo da barra superior
  if (hasQr) {
    const qrX = PAGE_W - ctx.mr - qrBoxSize;
    const qrY = topY + 5.5;
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...C_DIVIDER);
    doc.setLineWidth(0.2);
    doc.roundedRect(qrX - 1.5, qrY - 1.5, qrBoxSize + 3, qrBoxSize + 3, 1.2, 1.2, "FD");
    drawQRCode(doc, validationURL, qrX, qrY, qrBoxSize);
  }

  // Título em serif bold com auto-escala
  let titleSize = 15.2 * profile.headerScale;
  doc.setFont(FONT_SERIF, "bold");
  doc.setFontSize(titleSize);
  let titleLines = doc.splitTextToSize(safeTitle, titleMaxW);
  if (titleLines.length > 2) {
    titleSize = 13.4 * profile.headerScale;
    doc.setFontSize(titleSize);
    titleLines = doc.splitTextToSize(safeTitle, titleMaxW);
  }

  const lineGap = titleSize * 0.44;
  let titleY = eyebrowY + 7.2;
  doc.setTextColor(...C_INK);
  titleLines.forEach((line) => {
    doc.text(line, ml, titleY, { maxWidth: titleMaxW });
    titleY += lineGap;
  });

  // Filete dourado de acabamento + separador sutil
  const ruleY = Math.max(titleY + 0.5, hasQr ? topY + 28.5 : titleY + 0.5);
  doc.setDrawColor(...C_GOLD);
  doc.setLineWidth(0.65);
  doc.line(ml, ruleY, ml + 34, ruleY);
  doc.setDrawColor(...C_DIVIDER);
  doc.setLineWidth(0.18);
  doc.line(ml + 36, ruleY, PAGE_W - ctx.mr, ruleY);

  ctx.y = ruleY + 5.5;
  doc.setTextColor(...C_BODY);
};

// ─── Fundamento Legal ─────────────────────────────────────────────────────────

const renderLegalBasis = (ctx, legislation) => {
  const cleanLegislation = normalizePdfText(legislation);
  if (!cleanLegislation.trim()) return;
  const { doc, ml, cw } = ctx;

  doc.setFont(FONT_SERIF, "normal");
  doc.setFontSize(9.2);
  const lawLines = doc.splitTextToSize(cleanLegislation, cw - 12);
  const lineH = 3.9;
  const boxH = Math.max(11.5, 7.6 + lawLines.length * lineH);
  ensureSpace(ctx, boxH + 4);

  const boxY = ctx.y;
  doc.setFillColor(...C_SOFT_PAPER);
  doc.setDrawColor(...C_DIVIDER);
  doc.setLineWidth(0.2);
  doc.roundedRect(ml, boxY, cw, boxH, 1.2, 1.2, "FD");

  doc.setFillColor(...C_GOLD);
  doc.rect(ml, boxY, 1.8, boxH, "F");

  doc.setFont(FONT_SANS, "bold");
  doc.setFontSize(6.6);
  doc.setTextColor(...C_GOLD_DARK);
  doc.text("FUNDAMENTO LEGAL", ml + 5.5, boxY + 4.3);

  doc.setFont(FONT_SERIF, "normal");
  doc.setFontSize(9.2);
  doc.setTextColor(...C_INK);
  lawLines.forEach((line, idx) => {
    doc.text(line, ml + 5.5, boxY + 8.6 + idx * lineH);
  });

  ctx.y = boxY + boxH + 4.5;
  doc.setTextColor(...C_BODY);
};

// ─── Blocos de texto & cláusulas ──────────────────────────────────────────────

const renderParagraph = (ctx, text) => {
  if (!text || !text.trim()) return;
  renderTextBlock(ctx, text, ctx.profile.bodySize, {
    indent: 4,
    leading: ctx.profile.lineHeight,
  });
  ctx.y += ctx.profile.paragraphGap;
};

const renderClause = (ctx, clause) => {
  const hasTitle = Boolean(clause.title && clause.title.trim());
  const hasText = Boolean(clause.text && clause.text.trim());
  const hasParagraphs = Array.isArray(clause.paragraphs) && clause.paragraphs.some((p) => p && p.trim());
  if (!hasTitle && !hasText && !hasParagraphs) return;

  const { doc, ml, cw, profile } = ctx;
  const bodySize = profile.bodySize;
  const lineH = profile.lineHeight;

  doc.setFont(FONT_SERIF, "bold");
  doc.setFontSize(bodySize);
  const normalizedTitle = normalizePdfText(clause.title || "").trim();
  const titleAlreadyContainsClause = /^CLÁUSULA\b|^CLAUSULA\b/i.test(normalizedTitle);
  const badgeW = 24;
  const titleStart = titleAlreadyContainsClause ? 4.5 : badgeW + 7.5;
  const titleWidth = cw - titleStart - 2;
  const titleLines = hasTitle
    ? doc.splitTextToSize(normalizedTitle.toUpperCase(), titleWidth)
    : [];
  const titleRowH = 4.2;
  const headerH = hasTitle ? 3.5 + titleLines.length * titleRowH : 5.5;

  // Keep-with-next real: exige altura do cabeçalho + ao menos 2 linhas do primeiro texto.
  const firstSegment = hasText
    ? normalizePdfText(clause.text).trim().split("\n")[0] || ""
    : normalizePdfText((clause.paragraphs || []).find((p) => p && p.trim()) || "").trim().split("\n")[0] || "";
  const firstLinesCount = firstSegment
    ? Math.min(2, estimateSegmentLineCount(ctx, firstSegment, bodySize, { indent: 4.5 }))
    : 0;
  const minKeepHeight = headerH + 2.2 + firstLinesCount * lineH;
  ensureSpace(ctx, minKeepHeight);

  const headerY = ctx.y;

  // Barra vertical discreta no título da cláusula
  doc.setFillColor(...C_FOREST);
  doc.rect(ml, headerY - 0.8, 1.3, Math.max(5.4, headerH - 1.6), "F");

  if (!titleAlreadyContainsClause) {
    doc.setFillColor(...C_BADGE_BG);
    doc.setDrawColor(...C_GOLD_LIGHT);
    doc.setLineWidth(0.2);
    doc.roundedRect(ml + 3.5, headerY - 0.9, badgeW, 5.1, 0.9, 0.9, "FD");
    doc.setFont(FONT_SANS, "bold");
    doc.setFontSize(6.7);
    doc.setTextColor(...C_FOREST);
    doc.text(`CLÁUSULA ${clause.number || ""}`.trim(), ml + 3.5 + badgeW / 2, headerY + 2.6, { align: "center" });
  }

  if (hasTitle) {
    doc.setFont(FONT_SERIF, "bold");
    doc.setFontSize(bodySize);
    doc.setTextColor(...C_FOREST);
    titleLines.forEach((line, idx) => {
      doc.text(line, ml + titleStart, headerY + 2.8 + idx * titleRowH, { maxWidth: titleWidth });
    });
  }

  doc.setDrawColor(...C_DIVIDER);
  doc.setLineWidth(0.18);
  doc.line(ml + 3.5, headerY + headerH - 0.5, ml + cw, headerY + headerH - 0.5);

  ctx.y = headerY + headerH + 2.4;

  if (hasText) {
    renderTextBlock(ctx, clause.text, bodySize, { indent: 4.5, leading: lineH });
    ctx.y += profile.paragraphGap * 0.55;
  }

  if (hasParagraphs) {
    clause.paragraphs.forEach((p) => {
      const cleanParagraph = normalizePdfText(p).trim();
      if (!cleanParagraph) return;
      const indent = /^[§IVX\d]/.test(cleanParagraph) ? 8 : 4.5;
      renderTextBlock(ctx, cleanParagraph, bodySize, { indent, leading: lineH });
      ctx.y += profile.paragraphGap * 0.6;
    });
  }

  ctx.y += profile.clauseGap;
};

// ─── Fechamento, Local/Data & Assinaturas com Look-Ahead ──────────────────────

const measureSignatureRow = (ctx, row) => {
  const { doc, cw, profile } = ctx;
  const colW = row.columns === 1 ? Math.min(cw, 134) : (cw - 14) / 2;
  const lineW = row.columns === 1 ? Math.min(colW * 0.9, 122) : Math.min(colW * 0.88, 76);

  let maxBelowH = 0;
  const preparedItems = row.items.map((signer) => {
    doc.setFont(FONT_SERIF, "bold");
    doc.setFontSize(10);
    const nameLines = doc.splitTextToSize(normalizePdfText(signer.displayName || " "), lineW);
    const visibleNameLines = nameLines.length > 0 ? nameLines : [" "];

    const rawCpf = normalizePdfText(signer.displayCpf || "").trim();
    const cpfDigits = rawCpf.replace(/\D/g, "");
    const cpfLabel = rawCpf
      ? `${cpfDigits.length > 11 ? "CNPJ" : "CPF"}: ${rawCpf}`
      : "";

    doc.setFont(FONT_SANS, "bold");
    doc.setFontSize(7.2);
    const roleLines = doc.splitTextToSize(normalizePdfText(signer.displayRole || "").toUpperCase(), lineW);

    doc.setFont(FONT_SANS, "italic");
    doc.setFontSize(7.8);
    const assistedLines = signer.isAtRequest
      ? doc.splitTextToSize(normalizePdfText(signer.assistedText || ""), lineW)
      : [];
    const signerCpfLine = signer.isAtRequest && rawCpf ? `CPF do assinante a rogo: ${rawCpf}` : "";

    let belowH = 3.8 + visibleNameLines.length * 3.8;
    if (cpfLabel && !signer.isAtRequest) belowH += 3.5;
    if (roleLines.length > 0) belowH += roleLines.length * 3.2 + 1.0;
    if (assistedLines.length > 0) belowH += 1.4 + assistedLines.length * 3.3;
    if (signerCpfLine) belowH += 3.5;

    if (belowH > maxBelowH) maxBelowH = belowH;

    return {
      ...signer,
      lineW,
      visibleNameLines,
      cpfLabel: signer.isAtRequest ? "" : cpfLabel,
      roleLines,
      assistedLines,
      signerCpfLine,
    };
  });

  return {
    row,
    colW,
    height: profile.sigClearance + maxBelowH + profile.sigRowGap,
    items: preparedItems,
  };
};

const drawSignaturesHeader = (ctx, continuation = false) => {
  const { doc, ml, cw } = ctx;
  doc.setFillColor(...C_GOLD);
  doc.rect(ml, ctx.y, 2.2, 6.2, "F");
  doc.setFillColor(...C_FOREST);
  doc.rect(ml + 2.8, ctx.y, 0.9, 6.2, "F");

  doc.setFont(FONT_SANS, "bold");
  doc.setFontSize(7.8);
  doc.setTextColor(...C_FOREST);
  doc.text(continuation ? "ASSINATURAS (CONTINUACAO)" : "ASSINATURAS", ml + 6.5, ctx.y + 4.3);

  doc.setDrawColor(...C_GOLD_LIGHT);
  doc.setLineWidth(0.2);
  doc.line(ml + 6.5, ctx.y + 6.2, ml + cw, ctx.y + 6.2);

  ctx.y += 9.5;
  doc.setTextColor(...C_BODY);
};

const drawSignatureRow = (ctx, measuredRow) => {
  const { doc, ml, cw, profile } = ctx;
  const lineY = ctx.y + profile.sigClearance;
  const { row, colW, items } = measuredRow;
  const startX = row.columns === 1 ? ml + (cw - colW) / 2 : ml;
  const colStep = row.columns === 1 ? colW : colW + 14;

  items.forEach((item, idx) => {
    const cx = startX + idx * colStep + colW / 2;
    const lx = cx - item.lineW / 2;

    // Linha contínua de assinatura
    doc.setDrawColor(...C_BODY);
    doc.setLineWidth(0.25);
    doc.line(lx, lineY, lx + item.lineW, lineY);

    let cursorY = lineY + 4.1;

    // Nome completo (sem truncar)
    doc.setFont(FONT_SERIF, "bold");
    doc.setFontSize(10);
    doc.setTextColor(...C_INK);
    item.visibleNameLines.forEach((line) => {
      doc.text(line, cx, cursorY, { align: "center", maxWidth: item.lineW });
      cursorY += 3.8;
    });

    // CPF/CNPJ opcional
    if (item.cpfLabel) {
      doc.setFont(FONT_SANS, "normal");
      doc.setFontSize(8);
      doc.setTextColor(...C_SUBTLE);
      doc.text(item.cpfLabel, cx, cursorY, { align: "center", maxWidth: item.lineW });
      cursorY += 3.5;
    }

    // Papel contratual em caixa alta dourada
    if (item.roleLines.length > 0) {
      doc.setFont(FONT_SANS, "bold");
      doc.setFontSize(7.2);
      doc.setTextColor(...C_GOLD_DARK);
      cursorY += 0.3;
      item.roleLines.forEach((line) => {
        doc.text(line, cx, cursorY, { align: "center", maxWidth: item.lineW });
        cursorY += 3.2;
      });
    }

    // Nota de assinatura a rogo posicionada dinamicamente abaixo do papel
    if (item.assistedLines.length > 0) {
      doc.setFont(FONT_SANS, "italic");
      doc.setFontSize(7.8);
      doc.setTextColor(...C_SUBTLE);
      cursorY += 1.2;
      item.assistedLines.forEach((line) => {
        doc.text(line, cx, cursorY, { align: "center", maxWidth: item.lineW });
        cursorY += 3.3;
      });
      if (item.signerCpfLine) {
        doc.setFont(FONT_SANS, "normal");
        doc.setFontSize(7.6);
        doc.text(item.signerCpfLine, cx, cursorY + 0.2, { align: "center", maxWidth: item.lineW });
      }
    }
  });

  ctx.y += measuredRow.height;
  doc.setTextColor(...C_BODY);
};

const renderSignatures = (ctx, parties) => {
  if (!parties || parties.length === 0) return;

  const rows = planSignatureRows(parties, {
    layoutMode: ctx.useLargeSignatures ? "large" : "standard",
    signatureAtRequest: ctx.signatureAtRequest,
  });
  if (rows.length === 0) return;

  const measuredRows = rows.map((row) => measureSignatureRow(ctx, row));
  const headerH = 11.5;
  const totalRowsH = measuredRows.reduce((acc, r) => acc + r.height, 0);
  const fullBlockH = headerH + totalRowsH;
  const pageBodyCapacity = ctx.contentBottom - (ctx.profile.marginTop + 7);
  const remaining = ctx.contentBottom - ctx.y;

  // Se não cabe na página atual mas cabe inteiro em uma página limpa, mantém todo o bloco unido.
  if (fullBlockH > remaining && fullBlockH <= pageBodyCapacity) {
    newPage(ctx);
  } else {
    // No mínimo, garante Cabeçalho "ASSINATURAS" + 1ª linha juntos.
    ensureSpace(ctx, headerH + measuredRows[0].height);
  }

  ctx.y += 2;
  drawSignaturesHeader(ctx, false);

  measuredRows.forEach((measuredRow, rowIndex) => {
    if (rowIndex > 0 && ctx.y + measuredRow.height > ctx.contentBottom) {
      newPage(ctx);
      drawSignaturesHeader(ctx, true);
    }
    drawSignatureRow(ctx, measuredRow);
  });
};

const renderClosing = (ctx, text, nextBlocks = []) => {
  if (!text || !text.trim()) return;
  const closingH = estimateTextBlockHeight(ctx, text, ctx.profile.bodySize, {
    font: FONT_SERIF,
    style: "italic",
    leading: ctx.profile.lineHeight,
  });

  const nextDate = nextBlocks[0]?.type === "date" ? nextBlocks[0] : null;
  const sigBlock = nextBlocks.find((b) => b?.type === "signatures");
  let minPairFollowH = nextDate ? 10 : 0;
  if (sigBlock?.parties?.length) {
    const firstRows = planSignatureRows(sigBlock.parties, {
      layoutMode: ctx.useLargeSignatures ? "large" : "standard",
      signatureAtRequest: ctx.signatureAtRequest,
    });
    if (firstRows.length > 0) {
      minPairFollowH += 11 + measureSignatureRow(ctx, firstRows[0]).height;
    }
  }

  // Evita deixar fechamento solto ao pé da página antes de data/assinaturas
  const remaining = ctx.contentBottom - ctx.y;
  if (remaining < closingH + (nextDate ? 12 : 4)) {
    newPage(ctx);
  } else if (minPairFollowH > 0 && remaining >= closingH && remaining < closingH + minPairFollowH && remaining < 48) {
    newPage(ctx);
  }

  ctx.y += 1.5;
  renderTextBlock(ctx, text, ctx.profile.bodySize, {
    align: "justify",
    font: FONT_SERIF,
    style: "italic",
    color: C_SUBTLE,
    leading: ctx.profile.lineHeight,
  });
  ctx.y += 2;
  ctx.doc.setTextColor(...C_BODY);
  ctx.doc.setFont(FONT_SERIF, "normal");
};

const renderDate = (ctx, text, nextBlock = null) => {
  if (!text || !text.trim()) return;
  let lookAheadSigH = 0;
  if (nextBlock?.type === "signatures" && nextBlock.parties?.length) {
    const rows = planSignatureRows(nextBlock.parties, {
      layoutMode: ctx.useLargeSignatures ? "large" : "standard",
      signatureAtRequest: ctx.signatureAtRequest,
    });
    if (rows.length > 0) {
      lookAheadSigH = 11.5 + measureSignatureRow(ctx, rows[0]).height;
    }
  }
  const remaining = ctx.contentBottom - ctx.y;
  if (remaining < 10) {
    newPage(ctx);
  } else if (lookAheadSigH > 0 && remaining < 10 + lookAheadSigH && remaining < 46) {
    newPage(ctx);
  }

  ctx.y += 2.5;
  ctx.doc.setFont(FONT_SERIF, "normal");
  ctx.doc.setFontSize(ctx.profile.bodySize);
  ctx.doc.setTextColor(...C_INK);
  ctx.doc.text(normalizePdfText(text), PAGE_W / 2, ctx.y, { align: "center", maxWidth: ctx.cw });
  ctx.y += 6.5;
};

// ─── Testemunhas & Uso do Cartório ────────────────────────────────────────────

const renderWitnesses = (ctx, count = 2) => {
  ctx.witnessesRendered = true;
  ensureSpace(ctx, 29);
  ctx.y += 2.5;

  const { doc, ml, cw } = ctx;
  doc.setFont(FONT_SANS, "bold");
  doc.setFontSize(7.4);
  doc.setTextColor(...C_SUBTLE);
  doc.text("TESTEMUNHAS", ml, ctx.y);
  ctx.y += 9;

  const gap = 14;
  const colW = (cw - gap * (count - 1)) / count;
  for (let i = 0; i < count; i++) {
    const startX = ml + i * (colW + gap);
    const badgeCx = startX + 3.4;

    doc.setFillColor(...C_FOREST);
    doc.circle(badgeCx, ctx.y - 1.1, 3.1, "F");
    doc.setFont(FONT_SANS, "bold");
    doc.setFontSize(6.4);
    doc.setTextColor(255, 255, 255);
    doc.text(`${i + 1}`, badgeCx, ctx.y - 0.1, { align: "center" });

    const lineStart = startX + 8.5;
    const lineEnd = startX + colW;
    doc.setDrawColor(...C_BODY);
    doc.setLineWidth(0.22);
    doc.line(lineStart, ctx.y, lineEnd, ctx.y);

    doc.setFont(FONT_SANS, "normal");
    doc.setFontSize(6.6);
    doc.setTextColor(...C_SUBTLE);
    doc.text("Nome:", lineStart, ctx.y + 4.3);
    doc.text("CPF:", lineStart, ctx.y + 8.5);

    doc.setDrawColor(...C_DIVIDER);
    doc.setLineWidth(0.14);
    doc.line(lineStart + 10.5, ctx.y + 4.7, lineEnd, ctx.y + 4.7);
    doc.line(lineStart + 8.5, ctx.y + 8.9, Math.min(lineEnd, lineStart + 46), ctx.y + 8.9);
  }

  ctx.y += 13.5;
  doc.setTextColor(...C_BODY);
};

const renderStampSpace = (ctx) => {
  const { doc, ml, cw } = ctx;
  const remaining = ctx.contentBottom - ctx.y;
  let boxH = 16;

  // Adapta discretamente a altura dos quadros antes de criar uma página só de carimbo.
  if (remaining < 24.5) {
    if (remaining >= 20.5) {
      boxH = Math.max(12.5, remaining - 9);
    } else {
      newPage(ctx);
    }
  }

  ctx.y += 2;
  doc.setFont(FONT_SANS, "bold");
  doc.setFontSize(6.8);
  doc.setTextColor(...C_GOLD_DARK);
  doc.text("USO DO CARTORIO", PAGE_W / 2, ctx.y, { align: "center" });

  const dividerY = ctx.y + 1.5;
  doc.setDrawColor(...C_GOLD_LIGHT);
  doc.setLineWidth(0.16);
  doc.line(PAGE_W / 2 - 36, dividerY, PAGE_W / 2 + 36, dividerY);

  const boxY = dividerY + 2.8;
  const gap = 8;
  const boxW = (cw - gap) / 2;

  doc.setFillColor(...C_SOFT_PAPER);
  doc.setDrawColor(...C_DIVIDER);
  doc.setLineWidth(0.22);
  [ml, ml + boxW + gap].forEach((x) => {
    doc.roundedRect(x, boxY, boxW, boxH, 1.3, 1.3, "FD");
  });

  ctx.y = boxY + boxH + 4;
};

// ─── Cabeçalho corrido (2+) & rodapé global ─────────────────────────────────

const drawRunningChrome = (ctx) => {
  const { doc, ml, mr, cw, profile, docCode, documentTitle } = ctx;
  const totalPages = doc.getNumberOfPages();
  const shortTitle = normalizePdfText(documentTitle || "Documento Juridico").toUpperCase();
  const dateStr = new Date().toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);

    if (i >= 2) {
      const hy = profile.marginTop - 1.5;
      doc.setFont(FONT_SANS, "bold");
      doc.setFontSize(6.6);
      doc.setTextColor(...C_SUBTLE);
      const maxTitleW = cw * 0.65;
      const truncated = doc.splitTextToSize(shortTitle, maxTitleW)[0] || shortTitle;
      doc.text(truncated, ml, hy);

      doc.setFont(FONT_SANS, "normal");
      doc.setTextColor(...C_MUTED);
      doc.text(docCode ? `Codigo: ${docCode}` : "Kriou Docs", PAGE_W - mr, hy, { align: "right" });

      doc.setDrawColor(...C_DIVIDER);
      doc.setLineWidth(0.16);
      doc.line(ml, hy + 2, PAGE_W - mr, hy + 2);
    }

    const fy = PAGE_H - profile.marginBottom;
    doc.setDrawColor(...C_DIVIDER);
    doc.setLineWidth(0.16);
    doc.line(ml, fy - 2.6, PAGE_W - mr, fy - 2.6);

    doc.setFont(FONT_SANS, "bold");
    doc.setFontSize(6.8);
    doc.setTextColor(...C_SUBTLE);
    doc.text(docCode ? `Codigo: ${docCode}` : "", ml, fy + 0.8);

    doc.setFont(FONT_SANS, "normal");
    doc.text(`Pagina ${i} de ${totalPages}`, PAGE_W / 2, fy + 0.8, { align: "center" });
    doc.text(dateStr, PAGE_W - mr, fy + 0.8, { align: "right" });
  }
};

// ─── Renderização do corpo & fallback ─────────────────────────────────────────

const renderBody = (ctx, bodyBlocks) => {
  for (let i = 0; i < bodyBlocks.length; i++) {
    const block = bodyBlocks[i];
    if (!block) continue;
    switch (block.type) {
      case "title":
        break;
      case "paragraph":
        renderParagraph(ctx, block.text);
        break;
      case "clause":
        renderClause(ctx, block);
        break;
      case "closing":
        renderClosing(ctx, block.text, bodyBlocks.slice(i + 1));
        break;
      case "date":
        renderDate(ctx, block.text, bodyBlocks[i + 1] || null);
        break;
      case "signatures":
        renderSignatures(ctx, block.parties);
        break;
      case "witnesses":
        renderWitnesses(ctx, block.count || 2);
        break;
      default:
        break;
    }
  }
};

const renderFallback = (ctx, docType, formData, disabledFields) => {
  const { doc, ml, cw } = ctx;
  ctx.y += 2;
  doc.setFont(FONT_SERIF, "bold");
  doc.setFontSize(12.5);
  doc.setTextColor(...C_INK);
  doc.text((docType?.name || "DOCUMENTO").toUpperCase(), PAGE_W / 2, ctx.y, { align: "center" });
  ctx.y += 7;

  doc.setDrawColor(...C_GOLD);
  doc.setLineWidth(0.35);
  doc.line(PAGE_W / 2 - 22, ctx.y, PAGE_W / 2 + 22, ctx.y);
  ctx.y += 7;

  const sections = docType?.commonSections || [];
  sections.forEach((section) => {
    ensureSpace(ctx, 13);
    doc.setFont(FONT_SANS, "bold");
    doc.setFontSize(7.4);
    doc.setTextColor(...C_GOLD_DARK);
    doc.text(section.title.toUpperCase(), ml, ctx.y);
    ctx.y += 3.5;

    doc.setDrawColor(...C_DIVIDER);
    doc.setLineWidth(0.14);
    doc.line(ml, ctx.y - 1.4, ml + cw * 0.35, ctx.y - 1.4);
    ctx.y += 1.2;

    section.fields?.forEach((f) => {
      if (disabledFields[f.key]) return;
      const value = formData[f.key];
      if (!value || !String(value).trim()) return;
      ensureSpace(ctx, 8);
      doc.setFont(FONT_SANS, "bold");
      doc.setFontSize(6.6);
      doc.setTextColor(...C_SUBTLE);
      doc.text(f.label, ml, ctx.y);
      ctx.y += 3.8;
      renderTextBlock(ctx, String(value), ctx.profile.bodySize, { indent: 2.5, leading: ctx.profile.lineHeight });
      ctx.y += 1.6;
    });
    ctx.y += 2.5;
  });
};

// ─── Passagem única parametrizada por perfil de densidade ─────────────────────

const renderDocumentToPdf = (
  profileName,
  { formData, docType, disabledFields, body, hasStructuredBody, exactTitle, documentCode, validationURL, useLargeSignatures, signatureAtRequest },
) => {
  const profile = PDF_DENSITY_PROFILES[profileName] || PDF_DENSITY_PROFILES.comfortable;
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  doc.setCharSpace(0);

  const documentTitle = exactTitle || docType?.name || "Documento Jurídico";
  const ctx = {
    doc,
    page: 1,
    y: profile.marginTop,
    profile,
    ml: profile.marginX,
    mr: profile.marginX,
    cw: PAGE_W - profile.marginX * 2,
    contentBottom: PAGE_H - profile.marginBottom - 7,
    docCode: documentCode || "PRÉVIA — NÃO SALVO",
    useLargeSignatures,
    signatureAtRequest,
    witnessesRendered: false,
    documentTitle,
  };

  drawHeader(ctx, documentTitle, validationURL);
  renderLegalBasis(ctx, formData?._customLegislation || docType?.legislation);

  if (hasStructuredBody) renderBody(ctx, body);
  else renderFallback(ctx, docType, formData, disabledFields);

  // O art. 595 do Código Civil exige duas testemunhas na prestação de serviço
  // assinada a rogo. Nos demais modelos, o bloco também reforça a identificação.
  if (signatureAtRequest && !ctx.witnessesRendered) {
    renderWitnesses(ctx, 2);
  }

  renderStampSpace(ctx);
  drawRunningChrome(ctx);

  return {
    doc,
    finalY: ctx.y,
    pageCount: doc.getNumberOfPages(),
    profile,
  };
};

// ─── Export principal com auto-ajuste anti-órfã ──────────────────────────────

export const generateLegalPDF = (formData, docType, disabledFields = {}, variantId = null, metadata = {}) => {
  const useLargeSignatures = formData?._signatureLayout === "large";
  const signatureAtRequest = formData?._signatureAtRequestEnabled === "yes"
    ? {
        partyName: formData._signatureAtRequestPartyName || "",
        partyRole: formData._signatureAtRequestPartyRole || "",
        signerName: formData._signatureAtRequestSignerName || "",
        signerCpf: formData._signatureAtRequestSignerCpf || "",
        reason: formData._signatureAtRequestReason || "não poder assinar",
      }
    : null;

  const vId = variantId || docType?.defaultVariant;
  const customBlocks = Array.isArray(formData?._customCanvasBlocks) && formData._customCanvasBlocks.length > 0
    ? formData._customCanvasBlocks
    : null;
  const body = customBlocks || (vId ? getDocumentBody(docType?.id, vId, formData, disabledFields, formData?._templateSnapshot || docType) : null);
  const hasStructuredBody = Boolean(body && body.length > 0);
  const exactTitle = hasStructuredBody
    ? body.find((block) => block?.type === "title" && block.text)?.text
    : null;

  const sigBlock = hasStructuredBody ? body.find((b) => b?.type === "signatures") : null;
  const partyCount = sigBlock?.parties?.length || 2;
  const hasWitnesses = hasStructuredBody && body.some((b) => b?.type === "witnesses");

  const renderInput = {
    formData,
    docType,
    disabledFields,
    body,
    hasStructuredBody,
    exactTitle,
    documentCode: metadata.documentCode || null,
    validationURL: metadata.validationURL || null,
    useLargeSignatures,
    signatureAtRequest,
  };

  const initialProfile = choosePdfDensityProfile(body || [], {
    partyCount,
    hasWitnesses,
    signatureLayout: useLargeSignatures ? "large" : "standard",
    hasAtRequest: Boolean(signatureAtRequest),
  });

  const order = ["comfortable", "balanced", "compact"];
  let currentIndex = Math.max(0, order.indexOf(initialProfile));
  let best = renderDocumentToPdf(order[currentIndex], renderInput);

  // Refina a densidade quando a última página ficar pouco preenchida ou um contrato
  // padrão de até 2 partes transbordar para mais de 2 páginas.
  while (currentIndex < order.length - 1) {
    const lastPageContentH = best.finalY - best.profile.marginTop;
    const hasSparseTrailingPage = best.pageCount >= 2 && lastPageContentH < 44;
    const twoPartyOverflow = partyCount <= 2 && best.pageCount >= 3;
    const denseOverflow = best.pageCount >= 4;

    if (!hasSparseTrailingPage && !twoPartyOverflow && !denseOverflow) break;

    currentIndex += 1;
    const candidate = renderDocumentToPdf(order[currentIndex], renderInput);
    if (
      candidate.pageCount < best.pageCount
      || (candidate.pageCount === best.pageCount && candidate.finalY < best.finalY && hasSparseTrailingPage)
    ) {
      best = candidate;
    } else {
      break;
    }
  }

  return best.doc;
};

export const downloadLegalPDF = (doc, filename = "documento.pdf") => {
  doc.save(filename);
};

export const generatePDFByType = (docTypeId, formData) => {
  return generateLegalPDF(formData, { id: docTypeId, name: "Documento", fields: [] });
};

export default { generateLegalPDF, generatePDFByType, downloadLegalPDF };
