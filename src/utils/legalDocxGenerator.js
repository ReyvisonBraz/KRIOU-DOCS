import { planSignatureRows } from "../domain/documents/documentLayout";

const INLINE_FORMAT_REGEX = /(\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|\*[^*]+\*|__[^_]+__|<b>[\s\S]*?<\/b>|<i>[\s\S]*?<\/i>|<u>[\s\S]*?<\/u>)/gi;

function parseFormattedRuns(text, TextRun, baseStyle = {}) {
  const parts = String(text || "").split(INLINE_FORMAT_REGEX);
  return parts
    .filter((part) => part !== "")
    .map((part) => {
      if (/^\*\*\*[^*]+\*\*\*$/.test(part)) {
        return new TextRun({ text: part.slice(3, -3), bold: true, italics: true, ...baseStyle });
      }
      if (/^\*\*[^*]+\*\*$/.test(part)) {
        return new TextRun({ text: part.slice(2, -2), bold: true, ...baseStyle });
      }
      if (/^\*[^*]+\*$/.test(part)) {
        return new TextRun({ text: part.slice(1, -1), italics: true, ...baseStyle });
      }
      if (/^__[^_]+__$/.test(part)) {
        return new TextRun({ text: part.slice(2, -2), underline: {}, ...baseStyle });
      }
      if (/^<b>/i.test(part)) {
        return new TextRun({ text: part.slice(3, -4), bold: true, ...baseStyle });
      }
      if (/^<i>/i.test(part)) {
        return new TextRun({ text: part.slice(3, -4), italics: true, ...baseStyle });
      }
      if (/^<u>/i.test(part)) {
        return new TextRun({ text: part.slice(3, -4), underline: {}, ...baseStyle });
      }
      return new TextRun({ text: part, ...baseStyle });
    });
}

const NO_BORDERS = (BorderStyle) => ({
  top: { style: BorderStyle.NONE, size: 0, color: "auto" },
  bottom: { style: BorderStyle.NONE, size: 0, color: "auto" },
  left: { style: BorderStyle.NONE, size: 0, color: "auto" },
  right: { style: BorderStyle.NONE, size: 0, color: "auto" },
  insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "auto" },
  insideVertical: { style: BorderStyle.NONE, size: 0, color: "auto" },
});

function buildSignatureCellParagraphs(signer, { Paragraph, TextRun, AlignmentType }) {
  const runs = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 280, after: 40 },
      children: [
        new TextRun({
          text: "__________________________________",
          font: "Georgia",
          size: 20,
          color: "2A3038",
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 30 },
      children: [
        new TextRun({
          text: signer.displayName || "[Nome não informado]",
          font: "Georgia",
          size: 20,
          bold: true,
          color: "181E24",
        }),
      ],
    }),
  ];

  if (signer.displayCpf && !signer.isAtRequest) {
    const digits = String(signer.displayCpf).replace(/\D/g, "");
    const label = digits.length > 11 ? "CNPJ" : "CPF";
    runs.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 30 },
        children: [
          new TextRun({
            text: `${label}: ${signer.displayCpf}`,
            font: "Georgia",
            size: 17,
            color: "555555",
          }),
        ],
      }),
    );
  }

  if (signer.displayRole) {
    runs.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: signer.isAtRequest ? 40 : 120 },
        children: [
          new TextRun({
            text: String(signer.displayRole).toUpperCase(),
            font: "Georgia",
            size: 16,
            bold: true,
            color: "7D5F26",
          }),
        ],
      }),
    );
  }

  if (signer.isAtRequest && signer.assistedText) {
    runs.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 30 },
        children: [
          new TextRun({
            text: signer.assistedText,
            font: "Georgia",
            size: 17,
            italics: true,
            color: "555555",
          }),
        ],
      }),
    );
    if (signer.displayCpf) {
      runs.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 120 },
          children: [
            new TextRun({
              text: `CPF do assinante a rogo: ${signer.displayCpf}`,
              font: "Georgia",
              size: 17,
              color: "555555",
            }),
          ],
        }),
      );
    }
  }

  return runs;
}

/**
 * Gera um Blob .docx compatível com Microsoft Word e Google Docs a partir dos blocos do documento.
 */
export async function generateLegalDocxBlob({
  blocks = [],
  title = "Documento Jurídico",
  legislation = "",
  documentCode = "",
  revision = null,
  signatureLayout = "standard",
  signatureAtRequest = null,
}) {
  const docx = await import("docx");
  const {
    Document,
    Packer,
    Paragraph,
    TextRun,
    AlignmentType,
    Header,
    Footer,
    Table,
    TableRow,
    TableCell,
    WidthType,
    BorderStyle,
  } = docx;

  const children = [];
  const docTitleBlock = (blocks || []).find((b) => b?.type === "title" && b.text);
  const resolvedTitle = docTitleBlock?.text || title || "Documento Jurídico";

  for (const block of blocks || []) {
    if (!block) continue;

    if (block.type === "title") {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          keepNext: true,
          spacing: { after: 200 },
          children: parseFormattedRuns(block.text || title, TextRun, {
            font: "Georgia",
            size: 28,
            bold: true,
            color: "193A30",
          }),
        }),
      );
      if (legislation) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 260 },
            children: [
              new TextRun({
                text: `Fundamento Legal: ${legislation}`,
                font: "Georgia",
                size: 18,
                italics: true,
                color: "555555",
              }),
            ],
          }),
        );
      }
      continue;
    }

    if (block.type === "clause") {
      const normalizedTitle = String(block.title || "").trim();
      const heading = /^CLÁUSULA\b/i.test(normalizedTitle)
        ? normalizedTitle.toUpperCase()
        : `CLÁUSULA ${block.number || ""} — ${normalizedTitle}`.trim();
      children.push(
        new Paragraph({
          keepNext: true,
          spacing: { before: 220, after: 100 },
          children: [
            new TextRun({
              text: heading,
              font: "Georgia",
              size: 22,
              bold: true,
              color: "193A30",
            }),
          ],
        }),
      );
      if (block.text) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { after: 130, line: 300 },
            children: parseFormattedRuns(block.text, TextRun, {
              font: "Georgia",
              size: 21,
              color: "2A3038",
            }),
          }),
        );
      }
      for (const sub of block.paragraphs || []) {
        if (!sub) continue;
        children.push(
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { after: 110, line: 300 },
            indent: { left: 320 },
            children: parseFormattedRuns(sub, TextRun, {
              font: "Georgia",
              size: 20,
              color: "2A3038",
            }),
          }),
        );
      }
      continue;
    }

    if (block.type === "signatures") {
      const rows = planSignatureRows(block.parties || [], {
        layoutMode: signatureLayout,
        signatureAtRequest,
      });
      if (rows.length === 0) continue;

      children.push(
        new Paragraph({
          keepNext: true,
          spacing: { before: 260, after: 120 },
          children: [
            new TextRun({
              text: "ASSINATURAS",
              font: "Georgia",
              size: 20,
              bold: true,
              color: "193A30",
            }),
          ],
        }),
      );

      const borders = NO_BORDERS(BorderStyle);
      const tableRows = rows.map((row) => {
        const cells = row.columns === 1
          ? [
              new TableCell({
                width: { size: 100, type: WidthType.PERCENTAGE },
                borders,
                children: buildSignatureCellParagraphs(row.items[0], { Paragraph, TextRun, AlignmentType }),
              }),
            ]
          : row.items.map(
              (signer) =>
                new TableCell({
                  width: { size: 50, type: WidthType.PERCENTAGE },
                  borders,
                  children: buildSignatureCellParagraphs(signer, { Paragraph, TextRun, AlignmentType }),
                }),
            );

        return new TableRow({
          cantSplit: true,
          children: cells,
        });
      });

      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          borders,
          rows: tableRows,
        }),
      );
      continue;
    }

    if (block.type === "witnesses") {
      const count = block.count || 2;
      children.push(
        new Paragraph({
          keepNext: true,
          spacing: { before: 280, after: 100 },
          children: [
            new TextRun({
              text: "TESTEMUNHAS",
              font: "Georgia",
              size: 19,
              bold: true,
              color: "555555",
            }),
          ],
        }),
      );

      const borders = NO_BORDERS(BorderStyle);
      const colPercent = Math.floor(100 / count);
      const witnessCells = Array.from({ length: count }).map((_, idx) => (
        new TableCell({
          width: { size: colPercent, type: WidthType.PERCENTAGE },
          borders,
          children: [
            new Paragraph({
              spacing: { before: 220, after: 40 },
              children: [
                new TextRun({ text: `${idx + 1}. ________________________________`, font: "Georgia", size: 19 }),
              ],
            }),
            new Paragraph({
              spacing: { after: 30 },
              children: [
                new TextRun({ text: "Nome: ________________________________", font: "Georgia", size: 17, color: "666666" }),
              ],
            }),
            new Paragraph({
              spacing: { after: 80 },
              children: [
                new TextRun({ text: "CPF: ________________________", font: "Georgia", size: 17, color: "666666" }),
              ],
            }),
          ],
        })
      ));

      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          borders,
          rows: [new TableRow({ cantSplit: true, children: witnessCells })],
        }),
      );
      continue;
    }

    if (block.type === "date" || block.type === "closing" || block.type === "paragraph") {
      children.push(
        new Paragraph({
          alignment: block.type === "date" ? AlignmentType.CENTER : AlignmentType.JUSTIFIED,
          keepNext: block.type === "date" || block.type === "closing",
          spacing: { before: block.type === "date" ? 180 : block.type === "closing" ? 200 : 0, after: 150, line: 300 },
          children: parseFormattedRuns(block.text || "", TextRun, {
            font: "Georgia",
            size: 21,
            italics: block.type === "closing",
            color: block.type === "closing" ? "4B5563" : "2A3038",
          }),
        }),
      );
    }
  }

  const footerText = documentCode
    ? `Kriou Docs · Código ${documentCode}${revision ? ` · Revisão ${revision}` : ""}`
    : "Kriou Docs — Documento editável (.docx)";

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1260,
              right: 1180,
              bottom: 1260,
              left: 1260,
            },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: resolvedTitle.toUpperCase(),
                    font: "Georgia",
                    size: 15,
                    color: "888888",
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: footerText,
                    font: "Georgia",
                    size: 16,
                    color: "666666",
                  }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  return Packer.toBlob(doc);
}

export async function downloadLegalDocx(options) {
  const blob = await generateLegalDocxBlob(options);
  const safeBase = String(options?.title || "documento")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "documento";
  const filename = `${safeBase}.docx`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return { filename, blob };
}
