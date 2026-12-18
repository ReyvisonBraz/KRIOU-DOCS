/**
 * ============================================
 * KRIOU DOCS - Login Page
 * ============================================
 * Tela de acesso do cliente com preview do produto.
 */

import React, { useState, useEffect } from "react";
import { useApp } from "../context/AppContext";
import { Icon } from "../components/Icons";
import { ThemeToggle } from "../components/ThemeToggle";
import showToast from "../utils/toast";

const LoginPage = () => {
  const { navigate, signInWithGoogle, userId } = useApp();
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (userId) {
      navigate("dashboard", { replace: true });
    }
  }, [userId, navigate]);

  const handleGoogleLogin = async () => {
    setIsLoading(true);
    try {
      await signInWithGoogle();
      navigate("dashboard", { replace: true });
    } catch (err) {
      console.error("[LoginPage] Google OAuth error:", err);
      showToast.error("Erro ao iniciar login. Tente novamente.");
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden" style={{ background: "var(--navy)" }}>
      <style>{`
        .login-page {
          min-height: 100vh;
          min-height: 100dvh;
          display: grid;
          grid-template-columns: minmax(0, 1.06fr) minmax(380px, 0.94fr);
        }
        .login-visual {
          position: relative;
          padding: 36px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          border-right: 1px solid var(--border);
          background:
            linear-gradient(130deg, color-mix(in srgb, var(--teal) 6%, transparent), transparent 38%),
            linear-gradient(25deg, color-mix(in srgb, var(--gold) 5%, transparent), transparent 34%),
            var(--navy-light);
        }
        .login-preview-grid {
          display: grid;
          grid-template-columns: 1fr 0.78fr;
          gap: 18px;
          align-items: end;
          margin-top: 54px;
        }
        .login-pdf {
          min-height: 470px;
          border-radius: 10px;
          background: #fff;
          color: #202C27;
          box-shadow: 0 18px 44px rgba(31,50,40,0.12);
          overflow: hidden;
          transform: rotate(-2deg);
        }
        .login-panel {
          border: 1px solid var(--border);
          background: var(--surface);
          border-radius: 14px;
          padding: 18px;
          box-shadow: var(--card-shadow);
        }
        .login-form-wrap {
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 28px;
        }
        @media (max-width: 960px) {
          .login-page {
            grid-template-columns: 1fr;
          }
          .login-visual {
            display: none;
          }
          .login-form-wrap {
            min-height: 100vh;
            min-height: 100dvh;
          }
        }
      `}</style>

      <div className="login-page">
        <section className="login-visual" aria-hidden="true">
          <div className="flex items-center justify-between gap-4">
            <button
              onClick={() => navigate("landing")}
              className="font-display text-2xl font-black tracking-tight text-text bg-transparent border-none cursor-pointer"
            >
              <span className="text-coral">Kriou</span>Docs
            </button>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-text-muted">
              <Icon name="Lock" className="w-4 h-4 text-teal" />
              Acesso seguro
            </div>
          </div>

          <div>
            <p className="text-xs text-gold font-extrabold uppercase tracking-[0.16em] mb-4">
              Área do cliente
            </p>
            <h1 className="font-display text-[clamp(2.3rem,4.4vw,4.7rem)] font-black leading-none text-text max-w-[690px] mb-5">
              Seu workspace de documentos, rascunhos e PDFs.
            </h1>
            <p className="text-text-dim text-lg max-w-[560px] leading-relaxed">
              Acesse sua biblioteca, continue preenchimentos, duplique modelos e gere arquivos com layout adaptado ao conteúdo.
            </p>

            <div className="login-preview-grid">
              <div className="login-pdf">
                <div style={{ padding: "38px 38px 18px", textAlign: "center" }}>
                  <div style={{ height: 2, width: 118, margin: "0 auto 20px", background: "var(--doc-gold)" }} />
                  <div style={{ color: "#26342D", fontFamily: "Georgia, serif", fontSize: 24, fontWeight: 700 }}>CONTRATO</div>
                  <div style={{ height: 1, width: 76, margin: "22px auto 0", background: "var(--doc-gold)" }} />
                </div>
                <div style={{ margin: "0 32px", padding: "12px 16px", borderLeft: "3px solid var(--doc-gold)", background: "#F7F5EF", border: "1px solid #E8E4D9" }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: "#8B7148", marginBottom: 7 }}>FUNDAMENTO LEGAL</div>
                  <div style={{ height: 6, width: "82%", background: "#15151f", opacity: 0.16, borderRadius: 10 }} />
                </div>
                <div style={{ padding: "24px 32px", display: "grid", gap: 9 }}>
                  {[98, 88, 94, 78, 100, 64].map((w) => (
                    <div key={w} style={{ width: `${w}%`, height: 7, borderRadius: 10, background: "#24322A", opacity: 0.14 }} />
                  ))}
                </div>
                <div style={{ padding: "10px 32px 0", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 22 }}>
                  {["VENDEDOR", "COMPRADOR"].map((label) => (
                    <div key={label}>
                      <div style={{ borderTop: "1px dashed #30303a", height: 13 }} />
                      <div style={{ height: 6, width: "68%", margin: "0 auto 6px", borderRadius: 10, background: "#15151f", opacity: 0.13 }} />
                      <div style={{ fontSize: 8, fontWeight: 700, color: "#8B7148", textAlign: "center" }}>{label}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="login-panel">
                <p className="text-xs text-text-muted font-bold uppercase tracking-wide mb-4">Ações recentes</p>
                <div className="grid gap-3">
                  {[
                    ["Search", "Pesquisar CPF"],
                    ["Copy", "Copiar contrato"],
                    ["Archive", "Arquivar recibo"],
                    ["Download", "Baixar PDF"],
                  ].map(([icon, text]) => (
                    <div key={text} className="flex items-center gap-3 rounded-xl bg-surface-2 border border-border p-3">
                      <span className="w-9 h-9 rounded-lg bg-navy flex items-center justify-center text-teal">
                        <Icon name={icon} className="w-4 h-4" />
                      </span>
                      <span className="text-sm font-bold text-text-dim">{text}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 max-w-[640px]">
            {["PDF adaptável", "Busca rápida", "Mobile pronto"].map((item) => (
              <div key={item} className="surface-card" style={{ padding: "14px 16px", borderRadius: 14 }}>
                <Icon name="Check" className="w-4 h-4 text-success mb-2" />
                <p className="text-sm text-text font-bold m-0">{item}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="login-form-wrap">
          <div className="w-full max-w-[440px] animate-fade-up">
            <div className="flex items-center justify-between mb-8">
              <button
                onClick={() => navigate("landing")}
                className="group inline-flex items-center gap-1.5 text-text-muted hover:text-text transition-colors text-sm font-medium bg-transparent border-none cursor-pointer py-2 touch-target"
              >
                <Icon name="ChevronLeft" className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
                Voltar ao início
              </button>
              <ThemeToggle />
            </div>

            <div className="surface-card" style={{ padding: "32px", borderRadius: 14, boxShadow: "var(--card-shadow)" }}>
              <div className="mb-8">
                <button
                  onClick={() => navigate("landing")}
                  className="font-display text-[2rem] font-black tracking-tight text-text bg-transparent border-none cursor-pointer inline-block"
                >
                  <span className="text-coral">Kriou</span>Docs
                </button>
                <p className="text-xs text-text-muted uppercase tracking-[0.16em] font-bold mt-2 mb-0">
                  Login do cliente
                </p>
              </div>

              <h1 className="font-display text-[2rem] font-extrabold text-text mb-3 leading-tight">
                Entre para continuar
              </h1>
              <p className="text-text-dim text-[15px] leading-relaxed mb-8">
                Use sua conta Google para acessar documentos, rascunhos, histórico e PDFs gerados.
              </p>

              <button
                onClick={handleGoogleLogin}
                disabled={isLoading}
                className="w-full flex items-center justify-center gap-3 py-3.5 rounded-xl
                           bg-white text-gray-900 font-semibold text-[15px]
                           transition-all duration-200
                           hover:bg-gray-100 hover:shadow-lg
                           active:scale-[0.98]
                           disabled:opacity-60 disabled:cursor-not-allowed
                           focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/60 focus-visible:ring-offset-2 focus-visible:ring-offset-navy
                           touch-target"
              >
                {isLoading ? (
                  <>
                    <span className="w-5 h-5 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
                    Redirecionando...
                  </>
                ) : (
                  <>
                    <svg width="20" height="20" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12 0-6.627 5.373-12 12-12 3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24c0 11.045 8.955 20 20 20 11.045 0 20-8.955 20-20 0-1.341-.138-2.65-.389-3.917z"/>
                      <path fill="#FF3D00" d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"/>
                      <path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"/>
                      <path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303c-.792 2.237-2.231 4.166-4.087 5.571l6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"/>
                    </svg>
                    Continuar com Google
                  </>
                )}
              </button>

              <div className="grid grid-cols-3 gap-2 mt-6">
                {[
                  ["Lock", "Seguro"],
                  ["Save", "Rascunhos"],
                  ["Download", "PDF"],
                ].map(([icon, label]) => (
                  <div key={label} className="bg-surface-2 border border-border rounded-xl p-3 text-center">
                    <Icon name={icon} className="w-4 h-4 text-teal mx-auto mb-2" />
                    <span className="text-[11px] text-text-muted font-bold">{label}</span>
                  </div>
                ))}
              </div>

              <p className="text-xs text-text-muted text-center mt-6 leading-relaxed mb-0">
                Ao continuar, você concorda com os{" "}
                <span className="text-coral cursor-pointer font-medium hover:underline">Termos de Uso</span>
                {" "}e a{" "}
                <span className="text-coral cursor-pointer font-medium hover:underline">Política de Privacidade</span>.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default LoginPage;
