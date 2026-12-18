/**
 * ============================================
 * KRIOU DOCS - App Router Component
 * ============================================
 * Componente raiz que gerencia rotas (SPA sem router externo)
 * e providers globais.
 *
 * ARVORE DE COMPONENTES:
 *   ErrorBoundary (raiz)
 *   └── ThemeProvider
 *       └── AppProvider
 *           ├── PageRouter (pagina atual)
 *           └── Toaster (notificacoes)
 *
 * ROTEAMENTO:
 *   Usa estado interno (currentPage) + history.pushState.
 *   Nao usa React Router — as transicoes sao controladas pelo
 *   NavigationProvider no AppContext.
 *
 * CODE SPLITTING:
 *   Paginas internas (dashboard, editor, etc.) sao lazy-loaded.
 *   Landing e login sao eager (sempre na bundle inicial).
 *
 * LOGS: Prefixo [App] / [PageRouter] para facilitar filtragem.
 *
 * @module App
 */

import React, { Suspense, lazy } from "react";
import { AppProvider, useApp } from "./context/AppContext";
import { ThemeProvider } from "./components/Theme";
import { Spinner } from "./components/UI";
import ErrorBoundary from "./components/ErrorBoundary";
import { Toaster } from "sonner";

// Rotas eager (sempre na bundle inicial para transições instantâneas e sem falha de chunk)
import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import TemplatesPage from "./pages/TemplatesPage";
import LegalEditorPage from "./pages/LegalEditorPage";

// Helper resiliente para rotas lazy secundárias
const safeLazy = (importer) =>
  lazy(() =>
    importer().catch((err) => {
      console.warn("[App] Retrying lazy import after error:", err);
      return new Promise((resolve) => setTimeout(resolve, 250)).then(() => importer());
    })
  );

// Rotas lazy (code splitting — carregadas sob demanda)
const EditorPage          = safeLazy(() => import("./pages/EditorPage"));
const PreviewPage         = safeLazy(() => import("./pages/PreviewPage"));
const CheckoutPage        = safeLazy(() => import("./pages/CheckoutPage"));
const ProfilePage         = safeLazy(() => import("./pages/ProfilePage"));
const AdminPage           = safeLazy(() => import("./pages/AdminPage"));
const AuthCallbackPage    = safeLazy(() => import("./pages/AuthCallbackPage"));
const CompleteProfilePage = safeLazy(() => import("./pages/CompleteProfilePage"));
const WelcomePage         = safeLazy(() => import("./pages/WelcomePage"));
const VerifyDocumentPage  = safeLazy(() => import("./pages/VerifyDocumentPage"));

// ─── withNavigate — Injeta onNavigate em paginas que precisam ──────────────
// Necessario para AuthCallbackPage e CompleteProfilePage, que sao
// montadas antes do AppContext estar completamente pronto e precisam
// navegar programaticamente.
// eslint-disable-next-line no-unused-vars
const withNavigate = (Component) => {
  const Wrapped = (props) => {
    const { navigate } = useApp();
    return <Component {...props} onNavigate={navigate} />;
  };
  return Wrapped;
};

// ─── Rotas ──────────────────────────────────────────────────────────────────
const routes = {
  landing:         LandingPage,
  login:           LoginPage,
  authCallback:    withNavigate(AuthCallbackPage),
  completeProfile: withNavigate(CompleteProfilePage),
  welcome:         WelcomePage,
  dashboard:       DashboardPage,
  templates:       TemplatesPage,
  editor:          EditorPage,
  preview:         PreviewPage,
  checkout:        CheckoutPage,
  profile:         ProfilePage,
  legalEditor:     LegalEditorPage,
  admin:           AdminPage,
  verify:          VerifyDocumentPage,
};

// ─── PageFallback — tela de loading enquanto a pagina lazy carrega ──────────
const PageFallback = () => (
  <div className="min-h-screen flex items-center justify-center bg-navy">
    <Spinner size={36} />
  </div>
);

// ─── PageRouter — renderiza a pagina baseada em currentPage ────────────────
const PageRouter = () => {
  const { currentPage } = useApp();
  const PageComponent = routes[currentPage] || LandingPage;

  return (
    <Suspense fallback={<PageFallback />}>
      <div key={currentPage} className="page-enter">
        <PageComponent />
      </div>
    </Suspense>
  );
};

// ─── App — Componente raiz ─────────────────────────────────────────────────
// NOTA: Apenas um ErrorBoundary (na raiz). O segundo ErrorBoundary
// que antes envolvia PageRouter foi removido por ser redundante —
// o ErrorBoundary raiz ja captura erros de todos os filhos.
const App = () => {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AppProvider>
          <PageRouter />
          <Toaster
            position="bottom-center"
            toastOptions={{
              style: { fontFamily: "inherit", fontSize: 14 },
            }}
          />
        </AppProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
};

export default App;
