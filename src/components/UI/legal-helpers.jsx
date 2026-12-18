/**
 * ============================================
 * KRIOU DOCS - Legal Helper Components
 * ============================================
 * VariantSelector, SectionHeader, LegalHelpButton,
 * OptionalFieldToggle, ClientNoteBanner, LegalFieldRenderer
 *
 * Design: Luxury Refined + Bold Editorial
 * Colors and typography come from the shared Paper & Forest tokens.
 * Typography: 'Outfit' display, 'Plus Jakarta Sans' body
 *
 * @module components/ui/legal-helpers
 */

import React from "react";
import { suggestPersonNameCapitalization } from "../../domain/documents/nameCapitalization";

/* ───────────────────────────────────────────
 * Shared style constants
 * ─────────────────────────────────────────── */
const fontDisplay = "var(--font-display)";
const fontBody = "var(--font-body)";

const focusRing = {
  outline: "none",
  boxShadow: "0 0 0 2px var(--coral), 0 0 0 4px color-mix(in srgb, var(--coral) 22%, transparent)",
};

const touchTarget = { minHeight: 44, minWidth: 44 };

/* ───────────────────────────────────────────
 * 1. VariantSelector
 * ─────────────────────────────────────────── */
export const VariantSelector = ({ variants, selected, onSelect }) => {
  return (
    <div
      className="le-variant-selector"
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(195px, 1fr))",
        gap: 12,
        width: "100%",
      }}
    >
      {variants.map((variant) => {
        const isActive = selected === variant.id;
        return (
          <button
            key={variant.id}
            onClick={() => onSelect(variant.id)}
            style={{
              width: "100%",
              padding: "18px 20px",
              borderRadius: 12,
              border: isActive
                ? "2px solid var(--coral)"
                : "1px solid var(--border)",
              background: isActive ? "var(--surface-2)" : "var(--surface)",
              cursor: "pointer",
              textAlign: "left",
              transition: "all 0.2s ease",
              position: "relative",
              outline: "none",
              ...touchTarget,
            }}
            onFocus={(e) => {
              Object.assign(e.currentTarget.style, focusRing);
            }}
            onBlur={(e) => {
              e.currentTarget.style.boxShadow = "none";
            }}
            onMouseEnter={(e) => {
              if (!isActive) {
                e.currentTarget.style.borderColor = "var(--border-hover)";
                e.currentTarget.style.background = "var(--surface-2)";
                e.currentTarget.style.transform = "translateY(-1px)";
              }
            }}
            onMouseLeave={(e) => {
              if (!isActive) {
                e.currentTarget.style.borderColor = "var(--border)";
                e.currentTarget.style.background = "var(--surface)";
                e.currentTarget.style.transform = "translateY(0)";
              }
            }}
          >
            {/* Radio indicator */}
            <div
              style={{
                position: "absolute",
                top: 16,
                right: 16,
                width: 20,
                height: 20,
                borderRadius: "50%",
                border: isActive
                  ? "2px solid var(--coral)"
                  : "2px solid var(--border)",
                background: isActive ? "var(--coral)" : "transparent",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                transition: "all 0.2s ease",
              }}
            >
              {isActive && (
                <div
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    background: "#fff",
                  }}
                />
              )}
            </div>

            <div style={{ fontSize: 24, marginBottom: 10, lineHeight: 1 }}>
              {variant.icon}
            </div>
            <div
              style={{
                fontSize: 15,
                fontWeight: 600,
                fontFamily: fontDisplay,
                color: isActive ? "var(--coral)" : "var(--text)",
                marginBottom: 4,
                transition: "color 0.2s ease",
              }}
            >
              {variant.name}
            </div>
            <div
              style={{
                fontSize: 12,
                fontFamily: fontBody,
                color: "var(--text-muted)",
                lineHeight: 1.5,
              }}
            >
              {variant.description}
            </div>
          </button>
        );
      })}
    </div>
  );
};

/* ───────────────────────────────────────────
 * 2. SectionHeader
 * ─────────────────────────────────────────── */
export const SectionHeader = ({ title, subtitle, icon, number }) => {
  const icons = {
    user: "👤",
    money: "💰",
    building: "🏠",
    calendar: "📅",
    description: "📝",
    location: "📍",
    car: "🚗",
    help: "❓",
  };

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 14,
        padding: "18px 0 14px",
        borderBottom: "1px solid var(--border)",
        marginBottom: 20,
        marginTop: number > 1 ? 32 : 0,
      }}
    >
      {/* Icon container */}
      <div
        style={{
          width: 44,
          height: 44,
          borderRadius: 12,
          background: "var(--surface-2)",
          border: "1px solid var(--border)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 22,
          flexShrink: 0,
        }}
      >
        {icons[icon] || "📄"}
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            flexWrap: "wrap",
          }}
        >
          {number && (
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                fontFamily: fontDisplay,
                color: "var(--gold)",
                background: "rgba(212,175,55,0.1)",
                padding: "3px 10px",
                borderRadius: 6,
                letterSpacing: "0.04em",
                textTransform: "uppercase",
              }}
            >
              SEÇÃO {number}
            </span>
          )}
          <h3
            style={{
              fontSize: 17,
              fontWeight: 700,
              fontFamily: fontDisplay,
              color: "var(--text)",
              margin: 0,
              letterSpacing: "-0.01em",
            }}
          >
            {title}
          </h3>
        </div>
        {subtitle && (
          <p
            style={{
              fontSize: 13,
              fontFamily: fontBody,
              color: "var(--text-muted)",
              margin: "5px 0 0",
              lineHeight: 1.4,
            }}
          >
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
};

/* ───────────────────────────────────────────
 * 3. LegalHelpButton
 * ─────────────────────────────────────────── */
export const LegalHelpButton = ({ helpText, label }) => {
  const [open, setOpen] = React.useState(false);
  const [placement, setPlacement] = React.useState("below");
  const [maxPopupHeight, setMaxPopupHeight] = React.useState(420);
  const containerRef = React.useRef(null);
  const popupRef = React.useRef(null);
  const helpId = React.useId();

  // Close on outside click
  React.useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    const updatePlacement = () => {
      const trigger = containerRef.current?.querySelector("button");
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      const topBar = document.querySelector(".le-step-indicator");
      const topSafe = topBar?.getBoundingClientRect().bottom || 0;
      const bottomBar = [...document.querySelectorAll("body *")].find((el) => {
        const bounds = el.getBoundingClientRect();
        return (
          getComputedStyle(el).position === "fixed" &&
          bounds.bottom >= window.innerHeight - 1 &&
          bounds.top > window.innerHeight * 0.5
        );
      });
      const bottomSafe = bottomBar
        ? bottomBar.getBoundingClientRect().top
        : window.innerHeight;
      const roomBelow = Math.max(0, bottomSafe - rect.bottom - 8);
      const roomAbove = Math.max(0, rect.top - topSafe - 8);
      const preferred =
        roomBelow >= 220 || roomBelow >= roomAbove ? "below" : "above";
      const available = preferred === "above" ? roomAbove : roomBelow;
      setPlacement(preferred);
      setMaxPopupHeight(
        Math.max(120, Math.min(420, window.innerHeight * 0.54, available - 8)),
      );
    };
    const frame = requestAnimationFrame(updatePlacement);
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", updatePlacement);
    document.addEventListener("scroll", updatePlacement, true);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", updatePlacement);
      document.removeEventListener("scroll", updatePlacement, true);
    };
  }, [open]);

  return (
    <div
      ref={containerRef}
      style={{ position: "relative", display: "inline-flex" }}
    >
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label={label ? `Ajuda: ${label}` : "Ver ajuda"}
        aria-expanded={open}
        aria-controls={helpId}
        style={{
          width: 28,
          height: 28,
          borderRadius: 8,
          border: open
            ? "1.5px solid var(--coral)"
            : "1px solid var(--border)",
          background: open ? "var(--coral)" : "var(--surface-2)",
          color: open ? "#fff" : "var(--text-muted)",
          fontSize: 13,
          fontWeight: 700,
          fontFamily: fontDisplay,
          cursor: "pointer",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          transition: "all 0.2s ease",
          flexShrink: 0,
          outline: "none",
        }}
        onFocus={(e) => {
          if (!open) {
            Object.assign(e.currentTarget.style, focusRing);
          }
        }}
        onBlur={(e) => {
          if (!open) {
            e.currentTarget.style.boxShadow = "none";
          }
        }}
        onMouseEnter={(e) => {
          if (!open) {
            e.currentTarget.style.borderColor = "var(--coral)";
            e.currentTarget.style.color = "var(--coral)";
            e.currentTarget.style.background = "rgba(244,63,94,0.08)";
          }
        }}
        onMouseLeave={(e) => {
          if (!open) {
            e.currentTarget.style.borderColor = "var(--border)";
            e.currentTarget.style.color = "var(--text-muted)";
            e.currentTarget.style.background = "var(--surface-2)";
          }
        }}
      >
        ?
      </button>

      {open && (
        <div
          ref={popupRef}
          id={helpId}
          role="region"
          aria-label={label ? `Ajuda para ${label}` : "Ajuda do campo"}
          style={{
            position: "absolute",
            top: placement === "below" ? "calc(100% + 8px)" : "auto",
            bottom: placement === "above" ? "calc(100% + 8px)" : "auto",
            right: 0,
            width: 320,
            maxWidth: "calc(100vw - 48px)",
            maxHeight: `${maxPopupHeight}px`,
            overflowY: "auto",
            overscrollBehavior: "contain",
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: 12,
            padding: 16,
            zIndex: 100,
            boxShadow: "0 12px 40px rgba(0,0,0,0.5)",
            animation: "scale-in 0.2s ease-out both",
          }}
        >
          {/* Header */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              marginBottom: 12,
              paddingBottom: 10,
              borderBottom: "1px solid var(--border)",
            }}
          >
            <span style={{ fontSize: 16 }}>💡</span>
            <span
              style={{
                fontSize: 13,
                fontWeight: 700,
                fontFamily: fontDisplay,
                color: "var(--coral)",
                flex: 1,
              }}
            >
              {label ? `Ajuda: ${label}` : "Ajuda"}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Fechar ajuda"
              style={{
                ...touchTarget,
                background: "none",
                border: "none",
                color: "var(--text-muted)",
                cursor: "pointer",
                fontSize: 16,
                padding: "4px 8px",
                borderRadius: 6,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                lineHeight: 1,
                outline: "none",
                transition: "color 0.15s",
              }}
              onFocus={(e) => {
                e.currentTarget.style.color = "var(--coral)";
              }}
              onBlur={(e) => {
                e.currentTarget.style.color = "var(--text-muted)";
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = "var(--coral)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = "var(--text-muted)";
              }}
            >
              ✕
            </button>
          </div>

          {/* Help content */}
          {helpText ? (
            <div
              style={{
                fontSize: 13,
                fontFamily: fontBody,
                color: "var(--text-dim)",
                lineHeight: 1.65,
                whiteSpace: "pre-wrap",
              }}
            >
              {helpText}
            </div>
          ) : (
            <div
              style={{
                fontSize: 13,
                fontFamily: fontBody,
                color: "var(--text-muted)",
                fontStyle: "italic",
              }}
            >
              Nenhuma dica disponível para este campo.
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/* ───────────────────────────────────────────
 * 4. OptionalFieldToggle
 * ─────────────────────────────────────────── */
export const OptionalFieldToggle = ({ label, checked, onChange, ...rest }) => {
  return (
    <button
      onClick={onChange}
      {...rest}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        padding: "6px 14px 6px 8px",
        borderRadius: 10,
        border: "1px solid var(--border)",
        background: checked ? "var(--surface-2)" : "rgba(72,72,102,0.12)",
        cursor: "pointer",
        fontSize: 12,
        fontFamily: fontBody,
        color: checked ? "var(--text-dim)" : "var(--text-muted)",
        transition: "all 0.2s ease",
        outline: "none",
        ...touchTarget,
        minHeight: 36,
      }}
      onFocus={(e) => {
        Object.assign(e.currentTarget.style, focusRing);
      }}
      onBlur={(e) => {
        e.currentTarget.style.boxShadow = "none";
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = "var(--border-hover)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = "var(--border)";
      }}
    >
      {/* Toggle switch */}
      <div
        style={{
          width: 36,
          height: 20,
          borderRadius: 12,
          background: checked ? "var(--coral)" : "var(--border-hover)",
          position: "relative",
          transition: "background 0.2s ease",
          flexShrink: 0,
        }}
      >
        <div
          style={{
            width: 16,
            height: 16,
            borderRadius: "50%",
            background: "#fff",
            position: "absolute",
            top: 2,
            left: checked ? 18 : 2,
            transition: "left 0.2s ease",
            boxShadow: "0 1px 3px rgba(0,0,0,0.3)",
          }}
        />
      </div>
      <span>{checked ? label || "Preencher este campo" : "Campo desabilitado"}</span>
    </button>
  );
};

/* ───────────────────────────────────────────
 * 5. ClientNoteBanner
 * ─────────────────────────────────────────── */
export const ClientNoteBanner = ({ notes }) => {
  if (!notes || notes.length === 0) return null;

  return (
    <details
      style={{
        background: "rgba(212,175,55,0.06)",
        border: "1px solid rgba(212,175,55,0.3)",
        borderRadius: 14,
        padding: "0 16px",
        marginBottom: 16,
      }}
    >
      <summary style={{ minHeight: 48, display: "flex", alignItems: "center", gap: 9, cursor: "pointer", color: "var(--gold)", fontSize: 13, fontWeight: 700, fontFamily: fontDisplay }}>
        <span aria-hidden="true">ⓘ</span>
        Orientações úteis antes de assinar
        <span style={{ color: "var(--text-muted)", fontSize: 12, fontWeight: 500 }}>({notes.length})</span>
      </summary>

      <p style={{ margin: "0 0 10px", fontSize: 12, fontFamily: fontBody, color: "var(--text-dim)", lineHeight: 1.5 }}>
        Estas informações são gerais. Requisitos podem variar conforme o caso, o local e o órgão responsável; confirme antes de assinar.
      </p>

      <div style={{ display: "flex", flexDirection: "column", gap: 8, paddingBottom: 14 }}>
        {notes.map((note, i) => (
          <div
            key={i}
            style={{
              display: "flex",
              gap: 10,
              padding: "10px 14px",
              background: "rgba(212,175,55,0.05)",
              borderRadius: 9,
              border: "1px solid rgba(212,175,55,0.15)",
              fontSize: 13,
              fontFamily: fontBody,
              color: "var(--text)",
              lineHeight: 1.6,
            }}
          >
            <span
              style={{
                color: "var(--gold)",
                fontWeight: 700,
                flexShrink: 0,
                fontSize: 14,
                lineHeight: 1.6,
              }}
            >
              {i + 1}.
            </span>
            {note}
          </div>
        ))}
      </div>
    </details>
  );
};

/* ───────────────────────────────────────────
 * 6. LegalFieldRenderer
 * ─────────────────────────────────────────── */

/**
 * Composes a formatted help text from the field definition's rich help properties.
 */
const composeHelpText = (fieldDef) => {
  const sections = [];

  if (fieldDef.hint) {
    sections.push(`📖 O que é isso?\n${fieldDef.hint}`);
  }
  if (fieldDef.example) {
    sections.push(`✏️ Exemplo de preenchimento\n"${fieldDef.example}"`);
  }
  if (fieldDef.whyImportant) {
    sections.push(`🔒 Por que é importante?\n${fieldDef.whyImportant}`);
  }
  if (fieldDef.whatHappensIfEmpty) {
    sections.push(`⚠️ Se não preencher?\n${fieldDef.whatHappensIfEmpty}`);
  }
  if (fieldDef.whereFind) {
    sections.push(`📋 Onde encontrar\n${fieldDef.whereFind}`);
  }

  return sections.join("\n\n");
};

/**
 * Formats a raw string as a Brazilian phone number: (XX) XXXXX-XXXX
 */
const formatPhone = (raw) => {
  const digits = raw.replace(/\D/g, "").slice(0, 11);
  if (digits.length === 0) return "";
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 7) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
};

/**
 * Formats a raw string as a Brazilian CEP: XXXXX-XXX
 */
const formatCep = (raw) => {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
};

/**
 * Formats a raw string as a Brazilian CPF: XXX.XXX.XXX-XX
 */
const formatCpf = (raw) => {
  const digits = raw.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6)
    return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9)
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
};

/**
 * Formats a raw string as a Brazilian CNPJ: XX.XXX.XXX/XXXX-XX
 */
const formatCnpj = (raw) => {
  const digits = raw.replace(/\D/g, "").slice(0, 14);
  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  if (digits.length <= 8) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
  if (digits.length <= 12) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
};

/**
 * Formats either a CPF (<=11 digits) or CNPJ (>11 digits).
 */
const formatCpfOrCnpj = (raw) => {
  const digits = raw.replace(/\D/g, "").slice(0, 14);
  return digits.length > 11 ? formatCnpj(digits) : formatCpf(digits);
};

/**
 * Parses a raw numeric string as Brazilian currency (R$ X.XXX,XX).
 */
const formatMonetary = (raw) => {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  const numeric = parseInt(digits, 10) / 100;
  return numeric.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
};

export const LegalFieldRenderer = ({
  fieldDef,
  value,
  onChange,
  error,
  disabled,
  onToggleDisabled,
  onFocusField,
  onLookupCnpj,
}) => {
  const fieldId = React.useId();
  const errorId = `${fieldId}-error`;
  const isOptional = fieldDef.disableable && !fieldDef.required;
  const isDisabled = disabled;
  const nameSuggestion = fieldDef.personName
    ? suggestPersonNameCapitalization(value || "")
    : null;
  const hasHelp =
    fieldDef.hint ||
    fieldDef.example ||
    fieldDef.whereFind ||
    fieldDef.whyImportant ||
    fieldDef.whatHappensIfEmpty;

  const helpText = hasHelp ? composeHelpText(fieldDef) : "";

  /* Build shared input style, merging error state */
  const inputErrorStyle = error
    ? {
        borderColor: "var(--danger)",
        boxShadow: "0 0 0 3px color-mix(in srgb, var(--danger) 15%, transparent)",
      }
    : {};

  return (
    <div
      style={{
        marginBottom: 18,
        opacity: isDisabled ? 0.4 : 1,
        transition: "opacity 0.2s ease",
      }}
    >
      {/* Label row */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          marginBottom: 8,
        }}
      >
        <label
          htmlFor={fieldId}
          style={{
            fontSize: 13,
            fontWeight: 700,
            fontFamily: fontBody,
            color: "var(--text)",
            letterSpacing: "-0.005em",
            flex: 1,
          }}
        >
          {fieldDef.label}
          {fieldDef.required && (
            <span style={{ color: "var(--danger)", marginLeft: 3 }}>*</span>
          )}
          {isOptional && !fieldDef.required && (
            <span
              style={{
                fontSize: 11,
                color: "var(--text-muted)",
                fontWeight: 500,
                textTransform: "none",
                marginLeft: 6,
                letterSpacing: "0",
              }}
            >
              (opcional)
            </span>
          )}
        </label>

        {hasHelp && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 4,
              flexShrink: 0,
            }}
          >
            <LegalHelpButton helpText={helpText} label={fieldDef.label} />
          </div>
        )}
      </div>

      {/* Optional toggle */}
      {isOptional && (
        <div style={{ marginBottom: 8 }}>
          <OptionalFieldToggle
            checked={!isDisabled}
            onChange={onToggleDisabled}
            label="Preencher este campo"
          />
        </div>
      )}

      {/* Disabled notice */}
      {isDisabled && fieldDef.whatHappensIfEmpty && (
        <div
          style={{
            fontSize: 12,
            fontFamily: fontBody,
            color: "var(--text-muted)",
            padding: "8px 12px",
            background: "rgba(20,184,166,0.05)",
            borderRadius: 8,
            border: "1px solid rgba(20,184,166,0.12)",
            lineHeight: 1.5,
            display: "flex",
            alignItems: "flex-start",
            gap: 8,
          }}
        >
          <span style={{ flexShrink: 0, fontSize: 13 }}>ℹ️</span>
          {fieldDef.whatHappensIfEmpty}
        </div>
      )}

      {/* Input rendering */}
      {!isDisabled && (
        <>
          {fieldDef.type === "textarea" ? (
            <textarea
              id={fieldId}
              className="input-field"
              rows={4}
              placeholder={
                fieldDef.placeholder ||
                `Digite ${fieldDef.label.toLowerCase()}`
              }
              value={value || ""}
              aria-required={fieldDef.required || undefined}
              aria-invalid={error ? "true" : undefined}
              aria-describedby={error ? errorId : undefined}
              onFocus={() => onFocusField?.(fieldDef.key)}
              onChange={(e) => onChange(fieldDef.key, e.target.value)}
              style={{ resize: "vertical", ...inputErrorStyle }}
            />
          ) : fieldDef.type === "select" ? (
            <select
              id={fieldId}
              className="input-field"
              value={value || ""}
              aria-required={fieldDef.required || undefined}
              aria-invalid={error ? "true" : undefined}
              aria-describedby={error ? errorId : undefined}
              onFocus={() => onFocusField?.(fieldDef.key)}
              onChange={(e) => onChange(fieldDef.key, e.target.value)}
              style={inputErrorStyle}
            >
              <option value="">Selecione...</option>
              {fieldDef.options?.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          ) : fieldDef.type === "date" ? (
            <input
              id={fieldId}
              className="input-field"
              type="date"
              value={value || ""}
              aria-required={fieldDef.required || undefined}
              aria-invalid={error ? "true" : undefined}
              aria-describedby={error ? errorId : undefined}
              onFocus={() => onFocusField?.(fieldDef.key)}
              onChange={(e) => onChange(fieldDef.key, e.target.value)}
              style={inputErrorStyle}
            />
          ) : fieldDef.type === "email" ? (
            <input
              id={fieldId}
              className="input-field"
              type="email"
              placeholder={fieldDef.placeholder || "email@exemplo.com"}
              value={value || ""}
              aria-required={fieldDef.required || undefined}
              aria-invalid={error ? "true" : undefined}
              aria-describedby={error ? errorId : undefined}
              onFocus={() => onFocusField?.(fieldDef.key)}
              onChange={(e) => onChange(fieldDef.key, e.target.value)}
              style={inputErrorStyle}
            />
          ) : fieldDef.type === "phone" ? (
            <input
              id={fieldId}
              className="input-field"
              type="tel"
              placeholder={fieldDef.placeholder || "(XX) XXXXX-XXXX"}
              value={value || ""}
              aria-required={fieldDef.required || undefined}
              aria-invalid={error ? "true" : undefined}
              aria-describedby={error ? errorId : undefined}
              onFocus={() => onFocusField?.(fieldDef.key)}
              onChange={(e) =>
                onChange(fieldDef.key, formatPhone(e.target.value))
              }
              style={inputErrorStyle}
            />
          ) : fieldDef.type === "cep" ? (
            <input
              id={fieldId}
              className="input-field"
              type="text"
              placeholder={fieldDef.placeholder || "00000-000"}
              value={value || ""}
              aria-required={fieldDef.required || undefined}
              aria-invalid={error ? "true" : undefined}
              aria-describedby={error ? errorId : undefined}
              onFocus={() => onFocusField?.(fieldDef.key)}
              onChange={(e) =>
                onChange(fieldDef.key, formatCep(e.target.value))
              }
              style={inputErrorStyle}
            />
          ) : fieldDef.type === "cpf" ? (
            <input
              id={fieldId}
              className="input-field"
              type="text"
              placeholder={fieldDef.placeholder || "000.000.000-00"}
              value={value || ""}
              aria-required={fieldDef.required || undefined}
              aria-invalid={error ? "true" : undefined}
              aria-describedby={error ? errorId : undefined}
              onFocus={() => onFocusField?.(fieldDef.key)}
              onChange={(e) =>
                onChange(fieldDef.key, formatCpf(e.target.value))
              }
              style={inputErrorStyle}
            />
          ) : fieldDef.type === "cnpj" ? (
            <input
              id={fieldId}
              className="input-field"
              type="text"
              placeholder={fieldDef.placeholder || "00.000.000/0001-00"}
              value={value || ""}
              aria-required={fieldDef.required || undefined}
              aria-invalid={error ? "true" : undefined}
              aria-describedby={error ? errorId : undefined}
              onFocus={() => onFocusField?.(fieldDef.key)}
              onChange={(e) =>
                onChange(fieldDef.key, formatCnpj(e.target.value))
              }
              style={inputErrorStyle}
            />
          ) : fieldDef.type === "cpf_cnpj" ? (
            <input
              id={fieldId}
              className="input-field"
              type="text"
              placeholder={fieldDef.placeholder || "000.000.000-00 ou 00.000.000/0001-00"}
              value={value || ""}
              aria-required={fieldDef.required || undefined}
              aria-invalid={error ? "true" : undefined}
              aria-describedby={error ? errorId : undefined}
              onFocus={() => onFocusField?.(fieldDef.key)}
              onChange={(e) =>
                onChange(fieldDef.key, formatCpfOrCnpj(e.target.value))
              }
              style={inputErrorStyle}
            />
          ) : fieldDef.type === "monetary" || fieldDef.type === "money" ? (
            <input
              id={fieldId}
              className="input-field"
              type="text"
              placeholder={fieldDef.placeholder || "R$ 0,00"}
              value={value || ""}
              aria-required={fieldDef.required || undefined}
              aria-invalid={error ? "true" : undefined}
              aria-describedby={error ? errorId : undefined}
              onFocus={() => onFocusField?.(fieldDef.key)}
              onChange={(e) =>
                onChange(fieldDef.key, formatMonetary(e.target.value))
              }
              style={inputErrorStyle}
            />
          ) : (
            /* default: text */
            <input
              id={fieldId}
              className="input-field"
              type="text"
              autoCapitalize={fieldDef.personName ? "words" : undefined}
              placeholder={
                fieldDef.placeholder ||
                `Digite ${fieldDef.label.toLowerCase()}`
              }
              value={value || ""}
              aria-required={fieldDef.required || undefined}
              aria-invalid={error ? "true" : undefined}
              aria-describedby={error ? errorId : undefined}
              onFocus={() => onFocusField?.(fieldDef.key)}
              onChange={(e) => onChange(fieldDef.key, e.target.value)}
              style={inputErrorStyle}
            />
          )}

          {(fieldDef.type === "cnpj" || fieldDef.type === "cpf_cnpj")
            && onLookupCnpj
            && String(value || "").replace(/\D/g, "").length === 14 && (
            <div style={{ marginTop: 6 }}>
              <button
                type="button"
                onClick={() => onLookupCnpj(fieldDef.key, value)}
                style={{
                  minHeight: 36,
                  padding: "6px 12px",
                  borderRadius: 8,
                  border: "1px solid var(--border)",
                  background: "var(--surface-2)",
                  color: "var(--teal)",
                  fontSize: 12,
                  fontWeight: 700,
                  fontFamily: fontBody,
                  cursor: "pointer",
                }}
              >
                Buscar CNPJ na Receita (BrasilAPI)
              </button>
            </div>
          )}

          {nameSuggestion && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "4px 8px",
                marginTop: 6,
                fontSize: 12,
                fontFamily: fontBody,
                color: "var(--text-muted)",
                lineHeight: 1.4,
              }}
            >
              <span>Sugestão de iniciais maiúsculas:</span>
              <strong style={{ color: "var(--text)" }}>{nameSuggestion}</strong>
              <button
                type="button"
                onClick={() => onChange(fieldDef.key, nameSuggestion)}
                aria-label={`Usar sugestão de nome: ${nameSuggestion}`}
                style={{
                  minHeight: 40,
                  padding: "4px 10px",
                  borderRadius: 8,
                  border: "1px solid var(--border)",
                  background: "var(--surface-2)",
                  color: "var(--teal)",
                  fontSize: 12,
                  fontWeight: 700,
                  fontFamily: fontBody,
                  cursor: "pointer",
                }}
              >
                Usar sugestão
              </button>
            </div>
          )}

          {/* Inline example hint */}
          {fieldDef.example &&
            !error &&
            (value === "" || value === undefined) &&
            fieldDef.type !== "select" &&
            fieldDef.type !== "date" && (
              <div
                style={{
                  fontSize: 12,
                  fontFamily: fontBody,
                  color: "var(--text-muted)",
                  marginTop: 5,
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <span
                  style={{
                    color: "var(--teal)",
                    fontWeight: 600,
                  }}
                >
                  Ex:
                </span>
                {fieldDef.example}
              </div>
            )}

          {/* Error message */}
          {error && (
            <div
              id={errorId}
              role="alert"
              style={{
                fontSize: 12,
                fontFamily: fontBody,
                color: "var(--coral)",
                marginTop: 5,
              }}
            >
              {error}
            </div>
          )}
        </>
      )}
    </div>
  );
};
