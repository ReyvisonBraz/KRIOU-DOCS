import React, { useEffect, useState } from "react";
import { useApp } from "../context/AppContext";
import { AppNavbar, Button, Card } from "../components/UI";
import { Icon } from "../components/Icons";
import { verifyDocumentByCode } from "../services/DocumentVerificationService";
import showToast from "../utils/toast";

function extractInitialCodeFromLocation() {
  if (typeof window === "undefined") return "";
  const params = new URLSearchParams(window.location.search);
  const queryCode = params.get("code");
  if (queryCode) return queryCode.trim().toUpperCase();

  const match = window.location.pathname.match(/^\/v\/([^/?#]+)/i);
  return match?.[1] ? decodeURIComponent(match[1]).trim().toUpperCase() : "";
}

const formatVerifyDate = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
};

const VerifyDocumentPage = () => {
  const { navigate } = useApp();
  const [codeInput, setCodeInput] = useState(() => extractInitialCodeFromLocation());
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const runVerification = async (rawCode) => {
    const trimmed = String(rawCode || "").trim().toUpperCase();
    if (!trimmed) return;
    setLoading(true);
    try {
      const outcome = await verifyDocumentByCode(trimmed);
      setResult(outcome);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initial = extractInitialCodeFromLocation();
    if (initial) {
      runVerification(initial);
    }
  }, []);

  const handleSubmit = (event) => {
    event.preventDefault();
    runVerification(codeInput);
  };

  const handleCopyHash = async () => {
    if (!result?.contentHash) return;
    try {
      await navigator.clipboard?.writeText(result.contentHash);
      showToast.success("Hash SHA-256 copiado para a área de transferência.");
    } catch {
      showToast.info("Copie o hash exibido abaixo.");
    }
  };

  return (
    <div style={{ minHeight: "100vh", background: "var(--navy)", color: "var(--text)" }}>
      <AppNavbar
        title="Verificação de Autenticidade"
        mobileTitle="Verificar"
        rightAction={
          <Button variant="secondary" size="small" onClick={() => navigate("landing")}>
            Voltar ao Kriou Docs
          </Button>
        }
      />

      <main style={{ maxWidth: 680, margin: "32px auto", padding: "0 16px 72px" }}>
        <Card style={{ padding: "26px 24px", marginBottom: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                background: "rgba(20,184,166,0.14)",
                color: "var(--teal)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <Icon name="ShieldCheck" className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display" style={{ fontSize: 21, fontWeight: 800, margin: 0, color: "var(--text)" }}>
                Conferir Autenticidade de Documento
              </h1>
              <p style={{ margin: "2px 0 0", fontSize: 13, color: "var(--text-dim)" }}>
                Informe o código impresso no rodapé ou escaneie o QR Code do PDF emitido pelo Kriou Docs.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16 }}>
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="Ex.: KRD-DC-000000042"
              aria-label="Código do documento"
              className="input-field"
              style={{ flex: "1 1 220px", fontFamily: "monospace", letterSpacing: "0.04em" }}
            />
            <Button type="submit" variant="primary" disabled={loading || !codeInput.trim()}>
              {loading ? "Verificando..." : "Verificar código"}
            </Button>
          </form>
        </Card>

        {result?.found && (
          <Card
            style={{
              padding: "24px",
              border: "1.5px solid rgba(20,184,166,0.38)",
              background: "var(--surface)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 16 }}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "6px 12px",
                  borderRadius: 999,
                  background: "rgba(20,184,166,0.14)",
                  color: "var(--teal)",
                  fontSize: 12,
                  fontWeight: 800,
                }}
              >
                <Icon name="Check" className="w-4 h-4" />
                Documento Autêntico
              </span>
              <span style={{ fontFamily: "monospace", fontSize: 13, fontWeight: 700, color: "var(--gold)" }}>
                {result.code}
              </span>
            </div>

            <div style={{ display: "grid", gap: 10, fontSize: 13.5, marginBottom: 18 }}>
              <div>
                <strong style={{ color: "var(--text-muted)", fontSize: 11, textTransform: "uppercase", display: "block" }}>
                  Tipo de Documento
                </strong>
                <span style={{ fontWeight: 700 }}>
                  {result.documentTypeName}
                  {result.variantName ? ` — ${result.variantName}` : ""}
                </span>
              </div>
              <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
                <div>
                  <strong style={{ color: "var(--text-muted)", fontSize: 11, textTransform: "uppercase", display: "block" }}>
                    Revisão Registrada
                  </strong>
                  <span>v{result.revision}</span>
                </div>
                <div>
                  <strong style={{ color: "var(--text-muted)", fontSize: 11, textTransform: "uppercase", display: "block" }}>
                    Data de Emissão
                  </strong>
                  <span>{formatVerifyDate(result.issuedAt)}</span>
                </div>
                <div>
                  <strong style={{ color: "var(--text-muted)", fontSize: 11, textTransform: "uppercase", display: "block" }}>
                    Status
                  </strong>
                  <span style={{ textTransform: "capitalize" }}>{result.status}</span>
                </div>
              </div>
            </div>

            <div
              style={{
                padding: "12px 14px",
                borderRadius: 12,
                background: "var(--surface-2)",
                border: "1px solid var(--border)",
                marginBottom: 14,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 6 }}>
                <strong style={{ fontSize: 11, textTransform: "uppercase", color: "var(--text-muted)" }}>
                  Impressão Digital (SHA-256)
                </strong>
                <button
                  type="button"
                  onClick={handleCopyHash}
                  style={{
                    background: "none",
                    border: "1px solid var(--border)",
                    borderRadius: 6,
                    padding: "3px 8px",
                    fontSize: 11,
                    fontWeight: 700,
                    color: "var(--teal)",
                    cursor: "pointer",
                  }}
                >
                  Copiar hash
                </button>
              </div>
              <code style={{ fontSize: 11.5, wordBreak: "break-all", color: "var(--text-dim)" }}>
                {result.contentHash}
              </code>
            </div>

            <p style={{ margin: 0, fontSize: 12, color: "var(--text-muted)", lineHeight: 1.55 }}>
              Privacidade LGPD: esta consulta pública confirma apenas código, categoria, revisão e hash de integridade do documento, sem expor nomes, CPFs, RGs, endereços ou cláusulas privadas.
            </p>
          </Card>
        )}

        {result && !result.found && (
          <Card style={{ padding: 24, border: "1.5px solid rgba(244,63,94,0.35)" }}>
            <h2 style={{ fontSize: 16, fontWeight: 800, color: "var(--coral)", margin: "0 0 6px" }}>
              Documento não encontrado
            </h2>
            <p style={{ margin: 0, fontSize: 13.5, color: "var(--text-dim)", lineHeight: 1.5 }}>
              Não encontramos nenhum documento público registrado com o código <strong>{result.code || "informado"}</strong>. Confira se todas as letras e números foram digitados corretamente.
            </p>
          </Card>
        )}
      </main>
    </div>
  );
};

export default VerifyDocumentPage;
