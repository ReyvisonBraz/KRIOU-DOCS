/**
 * ============================================
 * KRIOU DOCS - ThemeToggle
 * ============================================
 * Botão de alternância entre tema claro/escuro.
 * Posicionado no topo (navbar), com destaque de cor
 * para chamar a atenção do cliente.
 */

import React from "react";
import { useTheme } from "./themeContext";
import { Icon } from "./Icons";

export const ThemeToggle = ({ variant = "navbar", className = "", label = true }) => {
  const { isDark, toggleMode } = useTheme();
  const nextLabel = isDark ? "Ativar tema claro" : "Ativar tema escuro";
  const IconComponent = isDark ? "Sun" : "Moon";

  if (variant === "landing") {
    return (
      <button
        type="button"
        onClick={toggleMode}
        aria-label={nextLabel}
        title={nextLabel}
        className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold cursor-pointer
          bg-surface text-text-dim border border-border shadow-sm
          hover:bg-surface-2 hover:text-text hover:shadow-md
          active:scale-[0.97] transition-all duration-200
          focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 focus-visible:ring-offset-2 focus-visible:ring-offset-navy
          touch-target ${className}`}
      >
        <Icon name={IconComponent} className="w-4 h-4" />
        {label && <span>{isDark ? "Claro" : "Escuro"}</span>}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleMode}
      aria-label={nextLabel}
      title={nextLabel}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        minHeight: 38,
        padding: "0 12px",
        borderRadius: 10,
        border: "1px solid var(--border)",
        background: "var(--surface-2)",
        color: isDark ? "var(--gold)" : "var(--text)",
        fontSize: 12,
        fontWeight: 700,
        fontFamily: "var(--font-body)",
        cursor: "pointer",
        transition: "all 0.2s ease",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = "var(--border-hover)";
        e.currentTarget.style.background = "var(--surface-3)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = "var(--border)";
        e.currentTarget.style.background = "var(--surface-2)";
      }}
      className={className}
    >
      <Icon name={IconComponent} className="w-4 h-4" />
      <span className="hidden sm:inline">{isDark ? "Claro" : "Escuro"}</span>
    </button>
  );
};

export default ThemeToggle;
