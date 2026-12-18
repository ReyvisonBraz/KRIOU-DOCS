/**
 * ============================================
 * KRIOU DOCS — Interactive Document Canvas
 * ============================================
 * Editor visual em folha A4 para navegador (Web & Mobile):
 * - Modo "document": permite editar livremente qualquer cláusula, parágrafo,
 *   título ou assinatura DEPOIS de preenchido o formulário, antes de salvar/gerar o PDF.
 * - Modo "template": permite ao Admin editar a estrutura matriz do modelo de contrato
 *   com inserção de variáveis {campo} e simulação em tempo real.
 */

import React, { useState, useRef, useEffect } from "react";
import { Icon } from "./Icons";
import { planSignatureRows, estimateCanvasSummary } from "../domain/documents/documentLayout";
import { CURATED_CLAUSES, CLAUSE_CATEGORIES } from "../data/clauseLibrary";

const ORDINAL_NUMBERS = [
  "PRIMEIRA",
  "SEGUNDA",
  "TERCEIRA",
  "QUARTA",
  "QUINTA",
  "SEXTA",
  "SÉTIMA",
  "OITAVA",
  "NONA",
  "DÉCIMA",
  "DÉCIMA PRIMEIRA",
  "DÉCIMA SEGUNDA",
  "DÉCIMA TERCEIRA",
  "DÉCIMA QUARTA",
  "DÉCIMA QUINTA",
  "DÉCIMA SEXTA",
  "DÉCIMA SÉTIMA",
  "DÉCIMA OITAVA",
  "DÉCIMA NONA",
  "VIGÉSIMA",
];

function renumberClauses(blocks) {
  let clauseIndex = 0;
  return blocks.map((b) => {
    if (b.type !== "clause") return b;
    const number = ORDINAL_NUMBERS[clauseIndex] || `${clauseIndex + 1}ª`;
    clauseIndex += 1;
    return { ...b, number };
  });
}

const FIRST_SIDE_PREFIXES = /^(vendedor|locador|doador|outorgante|contratante|comodante|recebedor|autorizante|companheiro1|permutante1)/i;
const SECOND_SIDE_PREFIXES = /^(comprador|locatario|donatario|outorgado|contratado|comodatario|pagador|companheiro2|permutante2)/i;

const resolveFieldPillPalette = (key) => {
  if (FIRST_SIDE_PREFIXES.test(key)) {
    return { bg: "#edf5f1", color: "#193a30", border: "#b8d4c7" };
  }
  if (SECOND_SIDE_PREFIXES.test(key)) {
    return { bg: "#faf4e6", color: "#7d5f26", border: "#e2d6ba" };
  }
  return { bg: "#f1f5f9", color: "#334155", border: "#cbd5e1" };
};

const renderFieldPill = (key, { fieldMetaMap = {}, activeFieldKey = null, onFieldClick = null, fallbackLabel = null, reactKey }) => {
  const label = fieldMetaMap[key]?.label || fallbackLabel || key.replace(/_/g, " ");
  const palette = resolveFieldPillPalette(key);
  const isActive = activeFieldKey === key;
  const sharedStyle = {
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    padding: "1px 8px",
    margin: "0 2px",
    borderRadius: 999,
    background: palette.bg,
    color: palette.color,
    border: `1px solid ${palette.border}`,
    boxShadow: isActive ? "0 0 0 2px #193a30" : "none",
    fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
    fontSize: "0.78em",
    fontWeight: 700,
    lineHeight: 1.45,
    verticalAlign: "baseline",
    cursor: onFieldClick ? "pointer" : "default",
  };

  if (onFieldClick) {
    return (
      <button
        key={reactKey}
        type="button"
        data-field-pill={key}
        data-active-field={isActive ? "true" : undefined}
        title={`Preencher: ${label}`}
        onClick={(e) => {
          e.stopPropagation();
          onFieldClick(key);
        }}
        style={sharedStyle}
      >
        {label}
      </button>
    );
  }

  return (
    <span
      key={reactKey}
      data-field-pill={key}
      data-active-field={isActive ? "true" : undefined}
      style={sharedStyle}
    >
      {label}
    </span>
  );
};

const FormattedText = ({ text, fieldMetaMap = {}, activeFieldKey = null, onFieldClick = null }) =>
  String(text || "")
    .split(/(\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|\*[^*]+\*|__[^_]+__|<b>[\s\S]*?<\/b>|<i>[\s\S]*?<\/i>|<u>[\s\S]*?<\/u>|\[[a-z0-9_]+\])/gi)
    .map((part, index) => {
      if (/^\*\*\*[^*]+\*\*\*$/.test(part)) return <strong key={index}><em>{part.slice(3, -3)}</em></strong>;
      if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={index}>{part.slice(2, -2)}</strong>;
      if (/^\*[^*]+\*$/.test(part)) return <em key={index}>{part.slice(1, -1)}</em>;
      if (/^__[^_]+__$/.test(part)) return <u key={index}>{part.slice(2, -2)}</u>;
      if (/^<b>/i.test(part)) return <strong key={index}>{part.slice(3, -4)}</strong>;
      if (/^<i>/i.test(part)) return <em key={index}>{part.slice(3, -4)}</em>;
      if (/^<u>/i.test(part)) return <u key={index}>{part.slice(3, -4)}</u>;
      if (/^\[[a-z0-9_]+\]$/i.test(part)) {
        const key = part.slice(1, -1);
        return renderFieldPill(key, {
          fieldMetaMap,
          activeFieldKey,
          onFieldClick,
          reactKey: index,
        });
      }
      return part;
    });

const AutoResizeTextarea = ({ value, onChange, onFocus, style, placeholder, rows = 1 }) => {
  const ref = useRef(null);

  const adjustHeight = (el) => {
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  };

  const formatSelection = (marker) => {
    const el = ref.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (start === end) { el.focus(); return; }
    const text = el.value;
    const wrapped = text.slice(start - marker.length, start) === marker && text.slice(end, end + marker.length) === marker;
    const next = wrapped
      ? text.slice(0, start - marker.length) + text.slice(start, end) + text.slice(end + marker.length)
      : text.slice(0, start) + marker + text.slice(start, end) + marker + text.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + (wrapped ? -marker.length : marker.length), end + (wrapped ? -marker.length : marker.length));
    });
  };

  return (
    <div>
      <div role="toolbar" aria-label="Formatação do texto" className="canvas-format-bar" style={{display: "flex", gap: 6, marginBottom: 8}}>
        {[ ["Negrito", "**"], ["Itálico", "*"] ].map(([label, marker]) => (
          <button type="button" key={label} onMouseDown={(e) => e.preventDefault()}
            onClick={() => formatSelection(marker)} style={{padding: "4px 9px", border: "1px solid #c9c3b2", borderRadius: 5, color: "#161d26", background: "#fff", cursor: "pointer", fontWeight: label === "Negrito" ? 700 : 400, fontStyle: label === "Itálico" ? "italic" : "normal"}}>{label}</button>
        ))}
      </div>
    <textarea
      ref={(el) => {
        ref.current = el;
        if (el) adjustHeight(el);
      }}
      rows={rows}
      value={value || ""}
      placeholder={placeholder}
      onFocus={(e) => {
        adjustHeight(e.target);
        onFocus?.(e);
      }}
      onChange={(e) => {
        adjustHeight(e.target);
        onChange(e.target.value);
      }}
      style={{
        width: "100%",
        resize: "none",
        overflow: "hidden",
        background: "transparent",
        border: "1px dashed transparent",
        borderRadius: 6,
        padding: "4px 6px",
        margin: "-4px -6px",
        outline: "none",
        transition: "border-color 0.15s ease, background 0.15s ease",
        ...style,
      }}
      aria-label={placeholder || "Texto do bloco"}
      className="canvas-editable-input"
    />
    </div>
  );
};

const CanvasContent = ({
  blocks = [],
  onChangeBlocks,
  legislation = "",
  onChangeLegislation,
  mode = "document", // "document" | "template"
  isCustomEdited = false,
  onResetToGenerated,
  availableVariables = [],
  signatureLayout = "standard",
  signatureAtRequest = null,
  documentCode = "",
  fieldMetaMap = {},
  activeFieldKey = null,
  onFieldClick = null,
  readOnly = false,
}) => {
  const draggedIndex = useRef(null);
  const sheetRef = useRef(null);
  const [selectedIndex, setSelectedIndex] = useState(null);
  const [editMode, setEditMode] = useState(!readOnly);
  const [activeFieldRef, setActiveFieldRef] = useState(null);
  const [showClauseLibrary, setShowClauseLibrary] = useState(false);
  const [clauseCategory, setClauseCategory] = useState("Todas");

  useEffect(() => {
    if (!readOnly || !activeFieldKey || !sheetRef.current) return;
    const pillEl = sheetRef.current.querySelector(`[data-field-pill="${activeFieldKey}"]`);
    if (pillEl && typeof pillEl.scrollIntoView === "function") {
      pillEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [readOnly, activeFieldKey]);

  const safeBlocks = Array.isArray(blocks) ? blocks : [];
  const sigBlock = safeBlocks.find((b) => b?.type === "signatures");
  const sigPreviewRows = sigBlock
    ? planSignatureRows(sigBlock.parties || [], { layoutMode: signatureLayout, signatureAtRequest })
    : [];
  const hasTitleBlock = safeBlocks.some((b) => b?.type === "title");
  const hasEditorialBlocks = hasTitleBlock || safeBlocks.some((b) => b?.type === "signatures");
  const docSummary = estimateCanvasSummary(safeBlocks, {
    signatureRows: sigPreviewRows,
    hasWitnesses: safeBlocks.some((b) => b?.type === "witnesses"),
    hasLegislation: Boolean(legislation),
  });

  const renderLegislationCallout = () => {
    if (!legislation && !(editMode && onChangeLegislation)) return null;
    return (
      <div
        style={{
          margin: hasTitleBlock ? "0 0 20px 0" : "0 0 18px 0",
          padding: "10px 14px",
          borderRadius: 8,
          background: "#f9f8f5",
          border: "1px solid #e4dfd2",
          borderLeft: "3px solid #9c7a38",
        }}
      >
        <div
          style={{
            fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
            fontSize: 9.5,
            fontWeight: 800,
            letterSpacing: "0.09em",
            textTransform: "uppercase",
            color: "#7d5f26",
            marginBottom: 4,
          }}
        >
          Fundamento Legal
        </div>
        {editMode && onChangeLegislation ? (
          <input
            type="text"
            value={legislation || ""}
            onChange={(e) => onChangeLegislation(e.target.value)}
            placeholder="Ex: Código Civil (Lei nº 10.406/2002), arts. 481 a 532"
            className="canvas-editable-input"
            style={{
              width: "100%",
              fontFamily: "Georgia, 'Times New Roman', serif",
              fontSize: 12.5,
              fontStyle: "italic",
              color: "#2a3038",
              background: "transparent",
              border: "1px dashed transparent",
              padding: "2px 6px",
              margin: "-2px -6px",
              outline: "none",
            }}
          />
        ) : (
          <p
            style={{
              margin: 0,
              fontFamily: "Georgia, 'Times New Roman', serif",
              fontSize: 12.5,
              lineHeight: 1.5,
              color: "#181e24",
            }}
          >
            {legislation}
          </p>
        )}
      </div>
    );
  };

  const updateBlock = (index, updater) => {
    const next = safeBlocks.map((b, i) => {
      if (i !== index) return b;
      return typeof updater === "function" ? updater(b) : { ...b, ...updater };
    });
    onChangeBlocks?.(next);
  };

  const moveBlock = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= safeBlocks.length) return;
    const next = [...safeBlocks];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChangeBlocks?.(renumberClauses(next));
    setSelectedIndex(target);
  };

  const removeBlock = (index) => {
    const next = safeBlocks.filter((_, i) => i !== index);
    onChangeBlocks?.(renumberClauses(next));
    setSelectedIndex(null);
  };

  const insertBlockAfter = (index, newBlock) => {
    const next = [...safeBlocks];
    const insertAt = index == null ? Math.max(next.length - 2, 0) : index + 1;
    next.splice(insertAt, 0, newBlock);
    onChangeBlocks?.(renumberClauses(next));
    setSelectedIndex(insertAt);
  };

  const handleAddClause = (afterIndex, preset = null) => {
    insertBlockAfter(afterIndex, {
      type: "clause",
      number: "NOVA",
      title: preset?.title || "NOVA CLÁUSULA",
      text:
        preset?.text ||
        (mode === "template"
          ? "Redija o texto da cláusula ou clique nas variáveis acima para inserir campos dinâmicos."
          : "Digite o conteúdo desta cláusula..."),
      paragraphs: preset?.paragraphs || [],
    });
  };

  const handleDuplicateBlock = (index) => {
    const source = safeBlocks[index];
    if (!source) return;
    insertBlockAfter(index, JSON.parse(JSON.stringify(source)));
  };

  const handleCopyFullText = () => {
    const lines = [];
    for (const b of safeBlocks) {
      if (b.type === "title" && b.text) lines.push(b.text.toUpperCase(), "");
      else if (b.type === "paragraph" && b.text) lines.push(b.text, "");
      else if (b.type === "clause") {
        lines.push(`CLÁUSULA ${b.number || ""} — ${b.title || ""}`.trim());
        if (b.text) lines.push(b.text);
        for (const p of b.paragraphs || []) lines.push(p);
        lines.push("");
      } else if (b.type === "closing" && b.text) lines.push(b.text, "");
      else if (b.type === "date" && b.text) lines.push(b.text, "");
    }
    if (legislation) lines.push(`Base Legal: ${legislation}`);
    navigator.clipboard?.writeText(lines.join("\n"));
  };

  const handleAddParagraphBlock = (afterIndex) => {
    insertBlockAfter(afterIndex, {
      type: "paragraph",
      text: "Novo parágrafo do instrumento contratual...",
    });
  };

  const handleAddClauseSubParagraph = (blockIndex) => {
    updateBlock(blockIndex, (b) => {
      const current = Array.isArray(b.paragraphs) ? b.paragraphs : [];
      const nextNum = current.length + 1;
      const prefix = current.length === 0 ? "Parágrafo único. " : `§ ${nextNum}º `;
      return {
        ...b,
        paragraphs: [...current, `${prefix}Digite o texto complementar desta cláusula.`],
      };
    });
  };

  const handleInsertVariable = (varKey) => {
    const token = `{${varKey}}`;
    if (activeFieldRef && typeof activeFieldRef.insertToken === "function") {
      activeFieldRef.insertToken(token);
      return;
    }
    if (selectedIndex != null && safeBlocks[selectedIndex]) {
      const blk = safeBlocks[selectedIndex];
      if (blk.type === "clause" || blk.type === "paragraph" || blk.type === "title" || blk.type === "closing" || blk.type === "date") {
        updateBlock(selectedIndex, { text: `${blk.text || ""} ${token}`.trim() });
      }
    }
  };

  return (
    <div style={{ width: "100%" }}>
      <style>{`
        .canvas-editable-input:hover {
          border-color: rgba(165, 135, 55, 0.45) !important;
          background: rgba(212, 175, 55, 0.04) !important;
        }
        .canvas-editable-input:focus {
          border-color: var(--doc-gold) !important;
          background: rgba(212, 175, 55, 0.08) !important;
        }
        .canvas-block-wrapper {
          position: relative;
          border-radius: 8px;
          transition: all 0.16s ease;
        }
        .canvas-block-wrapper.is-editable:hover {
          box-shadow: 0 0 0 1px rgba(165, 135, 55, 0.35);
          background: rgba(165, 135, 55, 0.03);
        }
        .canvas-block-wrapper.is-selected {
          box-shadow: 0 0 0 2px var(--doc-gold) !important;
          background: rgba(165, 135, 55, 0.05) !important;
        }
        .canvas-block-handle,
        .canvas-format-bar {
          max-height: 0;
          opacity: 0;
          overflow: hidden;
          margin-bottom: 0 !important;
          pointer-events: none;
          transition: opacity 0.15s ease, max-height 0.15s ease;
        }
        .canvas-block-wrapper.is-editable:hover .canvas-block-handle,
        .canvas-block-wrapper.is-editable:focus-within .canvas-block-handle,
        .canvas-block-wrapper.is-selected .canvas-block-handle,
        .canvas-block-wrapper.is-editable:hover .canvas-format-bar,
        .canvas-block-wrapper.is-editable:focus-within .canvas-format-bar,
        .canvas-block-wrapper.is-selected .canvas-format-bar {
          max-height: 44px;
          opacity: 1;
          margin-bottom: 6px !important;
          pointer-events: auto;
        }
        .canvas-sig-row-2 {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          column-gap: 36px;
          row-gap: 24px;
        }
        .canvas-stamp-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
        }
        .canvas-a4-sheet {
          overflow-wrap: break-word;
          word-break: normal;
        }
        @media (max-width: 640px) {
          .canvas-toolbar {
            flex-direction: column;
            align-items: stretch !important;
          }
          .canvas-a4-sheet {
            padding: 20px 16px 28px !important;
          }
          .canvas-sig-grid,
          .canvas-sig-row-2,
          .canvas-stamp-grid {
            grid-template-columns: 1fr !important;
            gap: 20px !important;
          }
        }
      `}</style>

      {/* ── Barra de Controle do Canvas ────────────────────────────────────── */}
      {!readOnly && (
        <div
          className="canvas-toolbar"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 10,
            padding: "12px 16px",
            marginBottom: 14,
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: 14,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => {
                setEditMode((prev) => !prev);
                setSelectedIndex(null);
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "8px 14px",
                borderRadius: 10,
                border: editMode ? "1.5px solid var(--teal)" : "1.5px solid var(--border)",
                background: editMode ? "rgba(20,184,166,0.12)" : "var(--surface-2)",
                color: editMode ? "var(--teal)" : "var(--text-dim)",
                fontSize: 12.5,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <Icon name={editMode ? "Edit" : "Eye"} className="w-4 h-4" />
              {editMode ? "Editor Canvas Ativo (Clique no texto para editar)" : "Modo Visualização Limpa"}
            </button>

            {isCustomEdited && (
              <span
                style={{
                  fontSize: 11.5,
                  fontWeight: 700,
                  padding: "4px 10px",
                  borderRadius: 999,
                  background: "rgba(212,175,55,0.14)",
                  color: "var(--gold)",
                  border: "1px solid rgba(212,175,55,0.3)",
                }}
              >
                Editado no Canvas
              </span>
            )}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            {editMode && (
              <>
                <button
                  type="button"
                  onClick={() => handleAddClause(selectedIndex)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "7px 12px",
                    borderRadius: 9,
                    border: "1px solid var(--border)",
                    background: "var(--surface-2)",
                    color: "var(--text)",
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  <Icon name="Plus" className="w-3.5 h-3.5" style={{ color: "var(--coral)" }} />
                  + Cláusula
                </button>

                <button
                  type="button"
                  onClick={() => setShowClauseLibrary((prev) => !prev)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                    padding: "7px 11px",
                    borderRadius: 9,
                    border: showClauseLibrary ? "1.5px solid var(--teal)" : "1px solid var(--border)",
                    background: showClauseLibrary ? "rgba(20,184,166,0.12)" : "var(--surface-2)",
                    color: showClauseLibrary ? "var(--teal)" : "var(--text)",
                    fontSize: 11.5,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  <Icon name="BookOpen" className="w-3.5 h-3.5" />
                  Biblioteca de Cláusulas
                </button>

                <button
                  type="button"
                  onClick={() => handleAddParagraphBlock(selectedIndex)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "7px 12px",
                    borderRadius: 9,
                    border: "1px solid var(--border)",
                    background: "var(--surface-2)",
                    color: "var(--text)",
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  + Parágrafo
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handleCopyFullText}
              title="Copiar texto integral do contrato"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "7px 11px",
                borderRadius: 9,
                border: "1px solid var(--border)",
                background: "var(--surface-2)",
                color: "var(--text-dim)",
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <Icon name="Copy" className="w-3.5 h-3.5" />
              Copiar Texto
            </button>

            {isCustomEdited && onResetToGenerated && (
              <button
                type="button"
                onClick={onResetToGenerated}
                title="Desfazer edições manuais do canvas e regerar a partir dos campos do formulário"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "7px 12px",
                  borderRadius: 9,
                  border: "1px solid rgba(244,63,94,0.3)",
                  background: "rgba(244,63,94,0.08)",
                  color: "var(--coral)",
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                <Icon name="RotateCcw" className="w-3.5 h-3.5" />
                Restaurar Original
              </button>
            )}
          </div>
        </div>
      )}

      {/* ── Biblioteca Curada de Cláusulas ────────────────────────────────── */}
      {!readOnly && editMode && showClauseLibrary && (
        <div
          style={{
            padding: "14px 16px",
            marginBottom: 14,
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: 14,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
            <strong style={{ fontSize: 12.5, color: "var(--text)" }}>
              Biblioteca Curada de Cláusulas
            </strong>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {CLAUSE_CATEGORIES.map((category) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => setClauseCategory(category)}
                  style={{
                    padding: "4px 10px",
                    borderRadius: 999,
                    border: clauseCategory === category ? "1px solid var(--teal)" : "1px solid var(--border)",
                    background: clauseCategory === category ? "rgba(20,184,166,0.14)" : "var(--surface-2)",
                    color: clauseCategory === category ? "var(--teal)" : "var(--text-dim)",
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {category}
                </button>
              ))}
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 8 }}>
            {CURATED_CLAUSES.filter((c) => clauseCategory === "Todas" || c.category === clauseCategory).map((clause) => (
              <button
                key={clause.id}
                type="button"
                onClick={() => {
                  handleAddClause(selectedIndex, clause);
                  setShowClauseLibrary(false);
                }}
                style={{
                  textAlign: "left",
                  padding: "10px 12px",
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                  background: "var(--surface-2)",
                  cursor: "pointer",
                }}
              >
                <div style={{ fontSize: 10, fontWeight: 800, color: "var(--gold)", textTransform: "uppercase", marginBottom: 2 }}>
                  {clause.category}
                </div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text)", marginBottom: 4 }}>
                  {clause.title}
                </div>
                <div style={{ fontSize: 11, color: "var(--text-muted)", lineHeight: 1.4 }}>
                  {clause.summary}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Barra de Variáveis (Exclusiva para Modo Template no Admin) ───── */}
      {mode === "template" && editMode && availableVariables.length > 0 && (
        <div
          style={{
            padding: "10px 14px",
            marginBottom: 14,
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: 12,
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.05em" }}>
            Variáveis disponíveis (clique para inserir na cláusula selecionada):
          </div>
          <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 4 }}>
            {availableVariables.map((v) => (
              <button
                key={v.key}
                type="button"
                onClick={() => handleInsertVariable(v.key)}
                title={`${v.label} ({${v.key}})`}
                style={{
                  padding: "4px 10px",
                  borderRadius: 8,
                  border: "1px solid rgba(20,184,166,0.28)",
                  background: "rgba(20,184,166,0.08)",
                  color: "var(--teal)",
                  fontSize: 11.5,
                  fontWeight: 600,
                  whiteSpace: "nowrap",
                  cursor: "pointer",
                  fontFamily: "monospace",
                }}
              >
                {`{${v.key}}`} <span style={{ fontFamily: "var(--font-body)", opacity: 0.75 }}>· {v.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Folha A4 Interativa ────────────────────────────────────────────── */}
      <div
        ref={sheetRef}
        style={{
          background: "#fcfbf9",
          borderRadius: 6,
          boxShadow: "0 2px 6px rgba(0,0,0,0.08), 0 12px 36px rgba(0,0,0,0.18), 0 0 0 1px rgba(25,58,48,0.08)",
          maxWidth: 800,
          margin: "0 auto",
          overflow: "hidden",
          color: "#181e24",
        }}
      >
        {/* Faixa arquitetural Forest + Burnished Gold no topo da folha */}
        <div style={{ height: 4, background: "#193a30" }} />
        <div style={{ height: 2, background: "#9c7a38" }} />

        <div
          className="canvas-a4-sheet"
          style={{
            padding: "clamp(24px, 4.5vw, 48px) clamp(18px, 5vw, 56px) clamp(32px, 5vw, 52px)",
          }}
        >
          {hasEditorialBlocks && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 8,
                paddingBottom: 12,
                marginBottom: 16,
                borderBottom: "1px solid #e4dfd2",
              }}
            >
              <span
                style={{
                  fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
                  fontSize: 10,
                  fontWeight: 800,
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  color: "#7d5f26",
                }}
              >
                Instrumento Particular · Kriou Docs
              </span>
              <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                <span
                  style={{
                    fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
                    fontSize: 10.5,
                    fontWeight: 700,
                    padding: "3px 9px",
                    borderRadius: 999,
                    background: "#f5f2ea",
                    border: "1px solid #e2d6ba",
                    color: "#193a30",
                  }}
                >
                  {`~${docSummary.estimatedPages} ${docSummary.estimatedPages === 1 ? "pág." : "págs."} A4 · Auto-ajuste`}
                </span>
                {documentCode && (
                  <span
                    style={{
                      fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
                      fontSize: 10,
                      fontWeight: 700,
                      padding: "3px 9px",
                      borderRadius: 999,
                      background: "rgba(25,58,48,0.08)",
                      color: "#193a30",
                    }}
                  >
                    {documentCode}
                  </span>
                )}
              </div>
            </div>
          )}

          {!hasTitleBlock && renderLegislationCallout()}
          {safeBlocks.map((block, index) => {
            const isSelected = editMode && selectedIndex === index;

            return (
              <div
                key={index}
                onDragOver={(e) => { if (editMode && draggedIndex.current !== null) e.preventDefault(); }}
                onDrop={(e) => {
                  e.preventDefault();
                  const source = draggedIndex.current;
                  draggedIndex.current = null;
                  if (!editMode || source === null || source === index) return;
                  const next = [...safeBlocks];
                  const [moved] = next.splice(source, 1);
                  next.splice(index, 0, moved);
                  onChangeBlocks?.(renumberClauses(next));
                  setSelectedIndex(index);
                }}
                onClick={() => editMode && setSelectedIndex(index)}
                className={`canvas-block-wrapper ${editMode ? "is-editable" : ""} ${isSelected ? "is-selected" : ""}`}
                style={{ padding: editMode ? "6px 8px" : 0, marginBottom: 8 }}
              >
                {editMode && <button type="button" draggable className="canvas-block-handle" aria-label={`Arrastar bloco ${index + 1}`}
                  onDragStart={(e) => { draggedIndex.current = index; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(index)); }}
                  onDragEnd={() => { draggedIndex.current = null; }}
                  style={{cursor: "grab", color: "#70613b", border: "1px solid #d8d1be", borderRadius: 5, background: "#fff", marginBottom: 8, padding: "3px 8px"}}>⠿ Arrastar bloco</button>}
                {/* Controles flutuantes do bloco selecionado */}
                {isSelected && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: 6,
                      padding: "4px 8px",
                      marginBottom: 8,
                      borderRadius: 6,
                      background: "#171c28",
                      color: "#fff",
                      fontSize: 11,
                      fontWeight: 700,
                    }}
                  >
                    <span style={{ color: "var(--doc-gold)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                      {block.type === "clause"
                        ? `Cláusula ${block.number || ""}`
                        : block.type === "title"
                        ? "Título do Documento"
                        : block.type === "paragraph"
                        ? "Parágrafo"
                        : block.type === "closing"
                        ? "Fechamento"
                        : block.type === "date"
                        ? "Local e Data"
                        : block.type === "signatures"
                        ? "Assinaturas"
                        : "Bloco"}
                    </span>

                    <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                      <button
                        type="button"
                        onClick={() => moveBlock(index, -1)}
                        disabled={index === 0}
                        title="Mover para cima"
                        style={{
                          padding: "3px 7px",
                          borderRadius: 4,
                          border: "none",
                          background: "rgba(255,255,255,0.12)",
                          color: "#fff",
                          cursor: index === 0 ? "not-allowed" : "pointer",
                          opacity: index === 0 ? 0.35 : 1,
                        }}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => moveBlock(index, 1)}
                        disabled={index === safeBlocks.length - 1}
                        title="Mover para baixo"
                        style={{
                          padding: "3px 7px",
                          borderRadius: 4,
                          border: "none",
                          background: "rgba(255,255,255,0.12)",
                          color: "#fff",
                          cursor: index === safeBlocks.length - 1 ? "not-allowed" : "pointer",
                          opacity: index === safeBlocks.length - 1 ? 0.35 : 1,
                        }}
                      >
                        ↓
                      </button>

                      {block.type === "clause" && (
                        <button
                          type="button"
                          onClick={() => handleAddClauseSubParagraph(index)}
                          style={{
                            padding: "3px 8px",
                            borderRadius: 4,
                            border: "none",
                            background: "rgba(20,184,166,0.25)",
                            color: "#5eead4",
                            cursor: "pointer",
                            fontWeight: 700,
                          }}
                        >
                          + § Parágrafo
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDuplicateBlock(index)}
                        title="Duplicar este bloco"
                        style={{
                          padding: "3px 8px",
                          borderRadius: 4,
                          border: "none",
                          background: "rgba(255,255,255,0.14)",
                          color: "#e2e8f0",
                          cursor: "pointer",
                          fontWeight: 700,
                        }}
                      >
                        Duplicar
                      </button>

                      <button
                        type="button"
                        onClick={() => handleAddClause(index)}
                        style={{
                          padding: "3px 8px",
                          borderRadius: 4,
                          border: "none",
                          background: "rgba(212,175,55,0.25)",
                          color: "#fde047",
                          cursor: "pointer",
                          fontWeight: 700,
                        }}
                      >
                        + Cláusula Abaixo
                      </button>

                      {safeBlocks.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeBlock(index)}
                          title="Excluir este bloco"
                          style={{
                            padding: "3px 8px",
                            borderRadius: 4,
                            border: "none",
                            background: "rgba(244,63,94,0.28)",
                            color: "#fda4af",
                            cursor: "pointer",
                            fontWeight: 700,
                          }}
                        >
                          Excluir
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Renderização por tipo de bloco */}
                {block.type === "title" && (
                  <div>
                    <div style={{ textAlign: "center", marginBottom: 18, marginTop: 2 }}>
                      {editMode ? (
                        <AutoResizeTextarea
                          value={block.text}
                          onFocus={() =>
                            setActiveFieldRef({
                              insertToken: (tok) => updateBlock(index, { text: `${block.text || ""} ${tok}`.trim() }),
                            })
                          }
                          onChange={(val) => updateBlock(index, { text: val })}
                          style={{
                            fontFamily: "Georgia, 'Times New Roman', serif",
                            fontSize: "clamp(16px, 2.8vw, 20px)",
                            fontWeight: 700,
                            color: "#181e24",
                            textTransform: "uppercase",
                            letterSpacing: "0.03em",
                            lineHeight: 1.35,
                            textAlign: "center",
                          }}
                        />
                      ) : (
                        <h3
                          style={{
                            fontFamily: "Georgia, 'Times New Roman', serif",
                            fontSize: "clamp(16px, 2.8vw, 20px)",
                            fontWeight: 700,
                            color: "#181e24",
                            textTransform: "uppercase",
                            letterSpacing: "0.03em",
                            lineHeight: 1.35,
                            margin: 0,
                          }}
                        >
                          <FormattedText text={block.text} fieldMetaMap={fieldMetaMap} activeFieldKey={activeFieldKey} onFieldClick={onFieldClick} />
                        </h3>
                      )}
                      <div
                        style={{
                          width: 48,
                          height: 2,
                          background: "var(--doc-gold)",
                          margin: "12px auto 0",
                          opacity: 0.9,
                        }}
                      />
                    </div>
                    {renderLegislationCallout()}
                  </div>
                )}

                {block.type === "paragraph" && (
                  <div style={{ marginBottom: 14 }}>
                    {editMode ? (
                      <AutoResizeTextarea
                        value={block.text}
                        onFocus={() =>
                          setActiveFieldRef({
                            insertToken: (tok) => updateBlock(index, { text: `${block.text || ""} ${tok}`.trim() }),
                          })
                        }
                        onChange={(val) => updateBlock(index, { text: val })}
                        style={{
                          fontFamily: "Georgia, 'Times New Roman', serif",
                          fontSize: 14.5,
                          color: "#2a3038",
                          lineHeight: 1.72,
                          textAlign: "justify",
                        }}
                      />
                    ) : (
                      <p
                        style={{
                          fontFamily: "Georgia, 'Times New Roman', serif",
                          fontSize: 14.5,
                          color: "#2a3038",
                          lineHeight: 1.72,
                          textAlign: "justify",
                          textIndent: "1.5em",
                          margin: 0,
                        }}
                      >
                        <FormattedText text={block.text} fieldMetaMap={fieldMetaMap} activeFieldKey={activeFieldKey} onFieldClick={onFieldClick} />
                      </p>
                    )}
                  </div>
                )}

                {block.type === "clause" && (
                  <div style={{ marginBottom: 16 }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        marginBottom: 8,
                        paddingBottom: 6,
                        paddingLeft: 10,
                        borderLeft: "3px solid #193a30",
                        borderBottom: "1px solid #e2e0d8",
                        flexWrap: "wrap",
                      }}
                    >
                      {!/^CLÁUSULA\b|^CLAUSULA\b/i.test(String(block.title || "").trim()) && (
                        <span
                          style={{
                            fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
                            fontSize: 10.5,
                            fontWeight: 800,
                            letterSpacing: "0.05em",
                            color: "#193a30",
                            background: "#f5f2ea",
                            border: "1px solid #e2d6ba",
                            padding: "2px 8px",
                            borderRadius: 4,
                            whiteSpace: "nowrap",
                          }}
                        >
                          CLÁUSULA {block.number}
                        </span>
                      )}
                      {editMode ? (
                        <input
                          type="text"
                          value={block.title || ""}
                          onChange={(e) => updateBlock(index, { title: e.target.value })}
                          placeholder="TÍTULO DA CLÁUSULA"
                          className="canvas-editable-input"
                          style={{
                            flex: 1,
                            minWidth: 160,
                            fontFamily: "Georgia, 'Times New Roman', serif",
                            fontSize: 14.5,
                            fontWeight: 700,
                            color: "#181e24",
                            textTransform: "uppercase",
                            letterSpacing: "0.02em",
                            background: "transparent",
                            border: "1px dashed transparent",
                            borderRadius: 4,
                            padding: "2px 6px",
                            outline: "none",
                          }}
                        />
                      ) : (
                        <span
                          style={{
                            fontFamily: "Georgia, 'Times New Roman', serif",
                            fontSize: 14.5,
                            fontWeight: 700,
                            color: "#181e24",
                            textTransform: "uppercase",
                            letterSpacing: "0.02em",
                          }}
                        >
                          {block.title}
                        </span>
                      )}
                    </div>

                    {(block.text !== undefined || editMode) && (
                      <div style={{ marginBottom: 6 }}>
                        {editMode ? (
                          <AutoResizeTextarea
                            value={block.text || ""}
                            placeholder="Texto principal (caput) da cláusula..."
                            onFocus={() =>
                              setActiveFieldRef({
                                insertToken: (tok) => updateBlock(index, { text: `${block.text || ""} ${tok}`.trim() }),
                              })
                            }
                            onChange={(val) => updateBlock(index, { text: val })}
                            style={{
                              fontFamily: "Georgia, 'Times New Roman', serif",
                              fontSize: 14.5,
                              color: "#2a3038",
                              lineHeight: 1.68,
                              textAlign: "justify",
                            }}
                          />
                        ) : (
                          block.text && (
                            <p
                              style={{
                                fontFamily: "Georgia, 'Times New Roman', serif",
                                fontSize: 14.5,
                                color: "#2a3038",
                                lineHeight: 1.68,
                                textAlign: "justify",
                                margin: "0 0 8px 0",
                              }}
                            >
                              <FormattedText text={block.text} fieldMetaMap={fieldMetaMap} activeFieldKey={activeFieldKey} onFieldClick={onFieldClick} />
                            </p>
                          )
                        )}
                      </div>
                    )}

                    {Array.isArray(block.paragraphs) && block.paragraphs.length > 0 && (
                      <div style={{ paddingLeft: 14, borderLeft: "2px solid rgba(156, 122, 56, 0.3)", display: "grid", gap: 6 }}>
                        {block.paragraphs.map((p, pIdx) => (
                          <div key={pIdx} style={{ display: "flex", alignItems: "flex-start", gap: 6 }}>
                            <div style={{ flex: 1 }}>
                              {editMode ? (
                                <AutoResizeTextarea
                                  value={p}
                                  onFocus={() =>
                                    setActiveFieldRef({
                                      insertToken: (tok) => {
                                        const nextP = [...block.paragraphs];
                                        nextP[pIdx] = `${nextP[pIdx] || ""} ${tok}`.trim();
                                        updateBlock(index, { paragraphs: nextP });
                                      },
                                    })
                                  }
                                  onChange={(val) => {
                                    const nextP = [...block.paragraphs];
                                    nextP[pIdx] = val;
                                    updateBlock(index, { paragraphs: nextP });
                                  }}
                                  style={{
                                    fontFamily: "Georgia, 'Times New Roman', serif",
                                    fontSize: 14,
                                    color: "#2a3038",
                                    lineHeight: 1.65,
                                    textAlign: "justify",
                                  }}
                                />
                              ) : (
                                <p
                                  style={{
                                    fontFamily: "Georgia, 'Times New Roman', serif",
                                    fontSize: 14,
                                    color: "#2a3038",
                                    lineHeight: 1.65,
                                    textAlign: "justify",
                                    margin: 0,
                                  }}
                                >
                                  <FormattedText text={p} fieldMetaMap={fieldMetaMap} activeFieldKey={activeFieldKey} onFieldClick={onFieldClick} />
                                </p>
                              )}
                            </div>
                            {isSelected && editMode && (
                              <button
                                type="button"
                                onClick={() => {
                                  const nextP = block.paragraphs.filter((_, i) => i !== pIdx);
                                  updateBlock(index, { paragraphs: nextP });
                                }}
                                title="Remover parágrafo"
                                style={{
                                  border: "none",
                                  background: "rgba(244,63,94,0.12)",
                                  color: "#e11d48",
                                  borderRadius: 4,
                                  padding: "2px 6px",
                                  fontSize: 11,
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                ×
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {block.type === "closing" && (
                  <div style={{ marginTop: 22, marginBottom: 10 }}>
                    {editMode ? (
                      <AutoResizeTextarea
                        value={block.text}
                        onFocus={() =>
                          setActiveFieldRef({
                            insertToken: (tok) => updateBlock(index, { text: `${block.text || ""} ${tok}`.trim() }),
                          })
                        }
                        onChange={(val) => updateBlock(index, { text: val })}
                        style={{
                          fontFamily: "Georgia, 'Times New Roman', serif",
                          fontSize: 14.5,
                          color: "#5c626b",
                          fontStyle: "italic",
                          lineHeight: 1.7,
                          textAlign: "justify",
                        }}
                      />
                    ) : (
                      <p
                        style={{
                          fontFamily: "Georgia, 'Times New Roman', serif",
                          fontSize: 14.5,
                          color: "#5c626b",
                          fontStyle: "italic",
                          lineHeight: 1.7,
                          textAlign: "justify",
                          margin: 0,
                        }}
                      >
                        <FormattedText text={block.text} fieldMetaMap={fieldMetaMap} activeFieldKey={activeFieldKey} onFieldClick={onFieldClick} />
                      </p>
                    )}
                  </div>
                )}

                {block.type === "date" && (
                  <div style={{ margin: "8px 0 32px 0", textAlign: "center" }}>
                    {editMode ? (
                      <input
                        type="text"
                        value={block.text || ""}
                        onChange={(e) => updateBlock(index, { text: e.target.value })}
                        className="canvas-editable-input"
                        style={{
                          width: "100%",
                          fontFamily: "Georgia, 'Times New Roman', serif",
                          fontSize: 15,
                          color: "#3a4048",
                          textAlign: "center",
                          background: "transparent",
                          border: "1px dashed transparent",
                          borderRadius: 6,
                          padding: "4px 8px",
                          outline: "none",
                        }}
                      />
                    ) : (
                      <p style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontSize: 15, color: "#3a4048", margin: 0 }}>
                        <FormattedText text={block.text} fieldMetaMap={fieldMetaMap} activeFieldKey={activeFieldKey} onFieldClick={onFieldClick} />
                      </p>
                    )}
                  </div>
                )}

                {block.type === "signatures" && (() => {
                  const rows = planSignatureRows(block.parties || [], {
                    layoutMode: signatureLayout,
                    signatureAtRequest,
                  });

                  const renderSignerSlot = (signer) => (
                    <div
                      key={signer.index}
                      style={{
                        textAlign: "center",
                        width: "100%",
                      }}
                    >
                      <div
                        style={{
                          borderBottom: "1.5px solid #2a3038",
                          marginBottom: 8,
                          minHeight: 42,
                        }}
                      />
                      {editMode ? (
                        <>
                          <input
                            type="text"
                            value={signer.role || ""}
                            onChange={(e) => {
                              const nextParties = [...(block.parties || [])];
                              nextParties[signer.index] = {
                                ...nextParties[signer.index],
                                role: e.target.value,
                              };
                              updateBlock(index, { parties: nextParties });
                            }}
                            className="canvas-editable-input"
                            style={{
                              width: "100%",
                              textAlign: "center",
                              fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
                              fontSize: 11.5,
                              fontWeight: 700,
                              letterSpacing: "0.05em",
                              textTransform: "uppercase",
                              color: "#7d5f26",
                              background: "transparent",
                              border: "1px dashed transparent",
                              outline: "none",
                            }}
                          />
                          <input
                            type="text"
                            value={mode === "template" ? signer.fieldKey || "" : signer.name || ""}
                            onChange={(e) => {
                              const nextParties = [...(block.parties || [])];
                              if (mode === "template") {
                                nextParties[signer.index] = {
                                  ...nextParties[signer.index],
                                  fieldKey: e.target.value,
                                };
                              } else {
                                nextParties[signer.index] = {
                                  ...nextParties[signer.index],
                                  name: e.target.value,
                                };
                              }
                              updateBlock(index, { parties: nextParties });
                            }}
                            className="canvas-editable-input"
                            style={{
                              width: "100%",
                              textAlign: "center",
                              fontFamily: "Georgia, 'Times New Roman', serif",
                              fontSize: 14,
                              fontWeight: 700,
                              color: "#181e24",
                              background: "transparent",
                              border: "1px dashed transparent",
                              outline: "none",
                            }}
                          />
                          {signer.cpf && (
                            <p
                              style={{
                                fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
                                fontSize: 11,
                                color: "#606870",
                                margin: "2px 0 0",
                              }}
                            >
                              {`${String(signer.cpf).replace(/\D/g, "").length > 11 ? "CNPJ" : "CPF"}: ${signer.cpf}`}
                            </p>
                          )}
                        </>
                      ) : (
                        <>
                          <p
                            style={{
                              fontFamily: "Georgia, 'Times New Roman', serif",
                              fontSize: 14,
                              fontWeight: 700,
                              color: "#181e24",
                              margin: "0 0 2px 0",
                              lineHeight: 1.35,
                            }}
                          >
                            {signer.displayName === "[Nome não informado]" && signer.fieldKey
                              ? renderFieldPill(signer.fieldKey, {
                                  fieldMetaMap,
                                  activeFieldKey,
                                  onFieldClick,
                                  fallbackLabel: signer.displayRole,
                                  reactKey: `sig-${signer.index}`,
                                })
                              : signer.displayName || `{${signer.fieldKey}}`}
                          </p>
                          {signer.displayCpf && !signer.isAtRequest && (
                            <p
                              style={{
                                fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
                                fontSize: 11.5,
                                color: "#606870",
                                margin: "0 0 3px 0",
                              }}
                            >
                              {`${String(signer.displayCpf).replace(/\D/g, "").length > 11 ? "CNPJ" : "CPF"}: ${signer.displayCpf}`}
                            </p>
                          )}
                          <p
                            style={{
                              fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
                              fontSize: 11,
                              fontWeight: 800,
                              letterSpacing: "0.06em",
                              textTransform: "uppercase",
                              color: "#7d5f26",
                              margin: 0,
                            }}
                          >
                            {signer.displayRole}
                          </p>
                          {signer.isAtRequest && (
                            <div style={{ marginTop: 6 }}>
                              <p
                                style={{
                                  fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
                                  fontSize: 11,
                                  fontStyle: "italic",
                                  color: "#606870",
                                  margin: "0 0 2px 0",
                                  lineHeight: 1.4,
                                }}
                              >
                                {signer.assistedText}
                              </p>
                              {signer.displayCpf && (
                                <p
                                  style={{
                                    fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
                                    fontSize: 10.5,
                                    color: "#606870",
                                    margin: 0,
                                  }}
                                >
                                  {`CPF do assinante a rogo: ${signer.displayCpf}`}
                                </p>
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  );

                  return (
                    <div style={{ marginTop: 26, marginBottom: 18 }}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          paddingBottom: 6,
                          marginBottom: 18,
                          borderBottom: "1px solid #e2d6ba",
                        }}
                      >
                        <span style={{ display: "inline-flex", gap: 2 }}>
                          <span style={{ width: 6, height: 14, background: "#9c7a38", borderRadius: 1 }} />
                          <span style={{ width: 3, height: 14, background: "#193a30", borderRadius: 1 }} />
                        </span>
                        <span
                          style={{
                            fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
                            fontSize: 11.5,
                            fontWeight: 800,
                            letterSpacing: "0.08em",
                            textTransform: "uppercase",
                            color: "#193a30",
                          }}
                        >
                          Assinaturas
                        </span>
                      </div>

                      <div style={{ display: "grid", gap: 24 }}>
                        {rows.map((row, rowIdx) =>
                          row.columns === 2 ? (
                            <div key={rowIdx} className="canvas-sig-row-2">
                              {row.items.map(renderSignerSlot)}
                            </div>
                          ) : (
                            <div
                              key={rowIdx}
                              style={{
                                maxWidth: signatureLayout === "large" ? 440 : 340,
                                width: "100%",
                                margin: "0 auto",
                              }}
                            >
                              {renderSignerSlot(row.items[0])}
                            </div>
                          ),
                        )}
                      </div>
                    </div>
                  );
                })()}

                {block.type === "witnesses" && (
                  <div style={{ marginTop: 26 }}>
                    <p
                      style={{
                        fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
                        fontSize: 11,
                        fontWeight: 800,
                        letterSpacing: "0.08em",
                        color: "#606870",
                        margin: "0 0 14px 0",
                      }}
                    >
                      TESTEMUNHAS
                    </p>
                    <div className="canvas-sig-row-2">
                      {Array.from({ length: block.count || 2 }).map((_, wIdx) => (
                        <div key={wIdx} style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
                          <span
                            style={{
                              fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
                              fontSize: 11,
                              fontWeight: 800,
                              color: "#ffffff",
                              background: "#193a30",
                              width: 22,
                              height: 22,
                              borderRadius: "50%",
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexShrink: 0,
                              marginTop: 12,
                            }}
                          >
                            {wIdx + 1}
                          </span>
                          <div style={{ flex: 1 }}>
                            <div style={{ borderBottom: "1.5px solid #2a3038", marginBottom: 6, minHeight: 34 }} />
                            <p style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif", fontSize: 10.5, color: "#606870", margin: "0 0 2px 0" }}>
                              Nome: ________________________________
                            </p>
                            <p style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif", fontSize: 10.5, color: "#606870", margin: 0 }}>
                              CPF: __________________________
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {readOnly && safeBlocks.some((b) => b?.type === "signatures") && (
            <div style={{ marginTop: 28, paddingTop: 14, borderTop: "1px dashed #dedad0" }}>
              <div
                style={{
                  fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
                  fontSize: 9.5,
                  fontWeight: 800,
                  letterSpacing: "0.1em",
                  textAlign: "center",
                  color: "#7d5f26",
                  marginBottom: 10,
                }}
              >
                USO DO CARTÓRIO
              </div>
              <div className="canvas-stamp-grid">
                {[0, 1].map((boxIdx) => (
                  <div
                    key={boxIdx}
                    style={{
                      height: 52,
                      borderRadius: 6,
                      background: "#f9f8f5",
                      border: "1px solid #dedad0",
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          <div style={{ marginTop: 24, paddingTop: 12, borderTop: "1px solid #e4dfd2", textAlign: "center" }}>
            <p style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif", fontSize: 9.5, color: "#80868e", letterSpacing: "0.06em", margin: 0 }}>
              DOCUMENTO GERADO POR KRIOU DOCS · {new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" }).toUpperCase()}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export const DocumentCanvas = (props) => {
  const [open, setOpen] = useState(false);
  const [zoom, setZoom] = useState(100);
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (typeof dialog.showModal === "function") {
      dialog.showModal();
    }
    return () => {
      document.body.style.overflow = previousOverflow;
      if (typeof dialog.close === "function") dialog.close();
    };
  }, [open]);

  return (
    <div style={{ position: "relative", width: "100%" }}>
      {/* Botão de destaque para abrir o Modal Fullscreen */}
      {!props.readOnly && (
        <div style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 12,
          padding: "14px 18px",
          marginBottom: 18,
          borderRadius: 14,
          background: "linear-gradient(135deg, rgba(16,185,129,0.12) 0%, rgba(59,130,246,0.08) 100%)",
          border: "1.5px solid rgba(16,185,129,0.35)",
          boxShadow: "0 4px 20px rgba(0,0,0,0.12)",
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: "var(--teal)",
              color: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}>
              <Icon name="Sparkles" className="w-5 h-5" />
            </div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 800, color: "var(--text)" }}>
                Editor A4 Imersivo em Tela Inteira
              </div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                Edite cláusulas com formatação, arraste para reordenar e veja a folha A4 em tamanho real.
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setOpen(true)}
            style={{
              padding: "10px 20px",
              borderRadius: 10,
              background: "var(--teal)",
              color: "#fff",
              fontWeight: 800,
              fontSize: 13,
              cursor: "pointer",
              border: "none",
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              boxShadow: "0 4px 14px rgba(16,185,129,0.35)",
              transition: "transform 0.15s ease",
            }}
            onMouseEnter={(e) => { e.currentTarget.style.transform = "translateY(-1px)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)"; }}
          >
            <Icon name="ExternalLink" className="w-4 h-4" />
            <span>Editar canvas em tela inteira</span>
          </button>
        </div>
      )}

      {/* Renderização base (preview na página) */}
      <div style={{ opacity: open ? 0.4 : 1, transition: "opacity 0.2s ease" }}>
        <CanvasContent {...props} readOnly={true} />
      </div>

      {/* Modal Fullscreen Imersivo */}
      {open && (
        <dialog
          ref={dialogRef}
          aria-label="Editor de documento em tela inteira"
          onCancel={() => setOpen(false)}
          onClose={() => setOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            width: "100vw",
            height: "100dvh",
            maxWidth: "none",
            maxHeight: "none",
            margin: 0,
            padding: 0,
            border: 0,
            background: "var(--navy, #0B0F19)",
            color: "var(--text, #F8FAFC)",
            display: "flex",
            flexDirection: "column",
            zIndex: 9999,
          }}
        >
          {/* Header Superior do Modal Fullscreen */}
          <header style={{
            position: "sticky",
            top: 0,
            zIndex: 30,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 16,
            padding: "12px 20px",
            background: "var(--surface, #141B2D)",
            borderBottom: "1px solid var(--border)",
            boxShadow: "0 4px 20px rgba(0,0,0,0.25)",
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{
                width: 38,
                height: 38,
                borderRadius: 10,
                background: "rgba(16,185,129,0.14)",
                color: "var(--teal)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}>
                <Icon name="FileText" className="w-5 h-5" />
              </div>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <strong style={{ fontSize: 15, color: "var(--text)" }}>
                    {props.mode === "template" ? "Estúdio de Modelos A4" : "Editor do Documento em Tela Cheia"}
                  </strong>
                  <span style={{
                    fontSize: 10,
                    fontWeight: 800,
                    padding: "2px 8px",
                    borderRadius: 999,
                    background: "rgba(59,114,93,0.12)",
                    color: "var(--teal)",
                    border: "1px solid rgba(59,114,93,0.28)",
                    textTransform: "uppercase",
                  }}>
                    Modo Edição
                  </span>
                </div>
                <p style={{ margin: "2px 0 0", fontSize: 12, color: "var(--text-muted)" }}>
                  Arraste blocos pelas alças, formate com Negrito/Itálico e pré-visualize fielmente a folha de impressão.
                </p>
              </div>
            </div>

            {/* Controles de Zoom & Concluir */}
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{
                display: "flex",
                alignItems: "center",
                gap: 4,
                padding: "4px 8px",
                borderRadius: 8,
                background: "var(--surface-2)",
                border: "1px solid var(--border)",
              }}>
                <button
                  type="button"
                  title="Diminuir zoom"
                  onClick={() => setZoom((z) => Math.max(60, z - 10))}
                  style={{
                    background: "none",
                    border: "none",
                    color: "var(--text)",
                    cursor: "pointer",
                    padding: "2px 6px",
                    fontSize: 14,
                    fontWeight: 700,
                  }}
                >
                  -
                </button>
                <button
                  type="button"
                  title="Resetar zoom para 100%"
                  onClick={() => setZoom(100)}
                  style={{
                    background: "none",
                    border: "none",
                    color: "var(--text-dim)",
                    cursor: "pointer",
                    fontSize: 12,
                    fontWeight: 700,
                    minWidth: 44,
                    textAlign: "center",
                    padding: "2px 4px",
                  }}
                >
                  {zoom}%
                </button>
                <button
                  type="button"
                  title="Aumentar zoom"
                  onClick={() => setZoom((z) => Math.min(140, z + 10))}
                  style={{
                    background: "none",
                    border: "none",
                    color: "var(--text)",
                    cursor: "pointer",
                    padding: "2px 6px",
                    fontSize: 14,
                    fontWeight: 700,
                  }}
                >
                  +
                </button>
              </div>

              <button
                autoFocus
                type="button"
                onClick={() => setOpen(false)}
                style={{
                  padding: "10px 20px",
                  borderRadius: 10,
                  background: "var(--coral)",
                  color: "#fff",
                  fontWeight: 800,
                  fontSize: 13,
                  cursor: "pointer",
                  border: "none",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  boxShadow: "0 4px 14px rgba(31,50,40,0.18)",
                }}
              >
                <Icon name="Check" className="w-4 h-4" />
                <span>Concluir edição</span>
              </button>
            </div>
          </header>

          {/* Área Central com Scroll e Zoom */}
          <main style={{
            flex: 1,
            overflowY: "auto",
            padding: "24px 16px 80px",
            background: "var(--navy, #0B0F19)",
          }}>
            <div style={{
              maxWidth: 960,
              margin: "0 auto",
              transform: `scale(${zoom / 100})`,
              transformOrigin: "top center",
              transition: "transform 0.15s ease",
            }}>
              <CanvasContent {...props} />
            </div>
          </main>
        </dialog>
      )}
    </div>
  );
};

export default DocumentCanvas;
