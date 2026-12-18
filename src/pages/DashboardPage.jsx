import { assertDocumentReadyForEmission } from "../domain/documents/emission";
import React, { useState, useCallback, useMemo } from "react";
import { useApp } from "../context/AppContext";
import { Icon } from "../components/Icons";
import { Button, AppNavbar, DocumentCard, EmptyState, SkeletonCard, Skeleton, ConfirmDialog } from "../components/UI";
import { useConfirm } from "../hooks/useConfirm";
import { DocumentAccessService } from "../services/DocumentAccessService";
import { DocumentService } from "../services/DocumentService";
import StorageService from "../utils/storage";
import showToast from "../utils/toast";
import { usePDF } from "../hooks/usePDF";
import { generateDocumentCode } from "../utils/documentCode";
import { getValidationURL } from "../utils/documentHash";
import { INITIAL_FORM_DATA } from "../data/constants";
import { getAvailableDocuments } from "../data/legalDocuments";
import {
  isDocumentPaid,
  isDocumentPaymentPending,
  isLocalDraftDocument,
  matchesDocumentPaymentFilter,
} from "../domain/documents/payment";
import { selectDashboardDocuments } from "../domain/documents/dashboard";

const DashboardPage = () => {
  const {
    navigate, formData, logout, profile,
    userDocuments, setUserDocuments, userId, isLoading,
    setCurrentStep,
    setLegalStep,
    setDocumentType, setSelectedVariant, setLegalFormData, setDisabledFields,
    setFormData, setEditingDocId, setSelectedTemplate,
  } = useApp();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("todos");
  const [archiveFilter, setArchiveFilter] = useState("ativos");
  const [statusFilter, setStatusFilter] = useState("todos");
  const [sortBy, setSortBy] = useState("recentes");
  const [renameDoc, setRenameDoc] = useState(null);
  const [renameTitle, setRenameTitle] = useState("");
  const { confirmState, requestConfirm, handleConfirm, handleCancel } = useConfirm();
  const { generatePDF } = usePDF();

  const handleCreateResume = () => {
    setEditingDocId(null);
    setFormData(INITIAL_FORM_DATA);
    setSelectedTemplate(null);
    setDocumentType(null);
    setCurrentStep(0);
    StorageService.clearDraft(userId, "resume");
    sessionStorage.setItem("kriou_template_category", "resume");
    navigate("templates");
  };

  const handleCreateLegalDocument = () => {
    setEditingDocId(null);
    setLegalFormData({});
    setDisabledFields({});
    StorageService.clearDraft(userId, "legal");

    const activeLegalModels = getAvailableDocuments();
    if (activeLegalModels.length === 1) {
      const onlyModel = activeLegalModels[0];
      setDocumentType(onlyModel);
      setSelectedVariant(onlyModel.defaultVariant || onlyModel.variants?.[0]?.id || "imovel");
      setLegalStep(0);
      navigate("legalEditor");
      return;
    }

    setDocumentType(null);
    setSelectedVariant(null);
    setLegalStep(0);
    sessionStorage.setItem("kriou_template_category", "legal");
    navigate("templates");
  };

  const allDocs = useMemo(() => userDocuments || [], [userDocuments]);

  const tabs = [
    { id: "todos", label: "Todos", icon: "FileText", filterType: "all" },
    { id: "compra-venda", label: "Compra e Venda", icon: "FileText", filterType: "documentType" },
    { id: "resume", label: "Currículos", icon: "User", filterType: "type" },
  ];

  const visibleTabs = tabs;

  const TAB_FILTER_TYPE = Object.fromEntries(tabs.map(t => [t.id, t.filterType]));

  const filteredDocs = useMemo(() => selectDashboardDocuments(allDocs, {
    activeTab, archiveFilter, statusFilter, searchQuery, sortBy, tabFilterType: TAB_FILTER_TYPE,
  }), [allDocs, activeTab, archiveFilter, statusFilter, searchQuery, sortBy, TAB_FILTER_TYPE]);

  const sendDocumentToCheckout = useCallback((doc) => {
    if (!doc?.id) return;

    if (doc.type === "resume") {
      setFormData(doc.formData || INITIAL_FORM_DATA);
      if (doc.templateId) {
        setSelectedTemplate({ id: doc.templateId, name: doc.templateName || "Modelo" });
      }
      setDocumentType(null);
    } else {
      setDocumentType({ id: doc.documentType, name: doc.documentTypeName || "Documento" });
      setSelectedVariant(doc.variantId || doc.variant || null);
      setLegalFormData(doc.legalData || {});
      setDisabledFields({});
      setLegalStep(1);
    }

    setEditingDocId(doc.id);
    showToast.info(
      isDocumentPaymentPending(doc)
        ? "Conclua o pagamento para liberar este documento."
        : "Este documento ainda não está pago. Finalize o pagamento para liberar o PDF."
    );
    navigate("checkout");
  }, [
    navigate,
    setDisabledFields,
    setDocumentType,
    setEditingDocId,
    setFormData,
    setLegalFormData,
    setLegalStep,
    setSelectedTemplate,
    setSelectedVariant,
  ]);

  const handleEditDocument = (doc, openInCanvas = false) => {
    if (doc.type === "resume") {
      if (doc.status === "finalizado" && doc.formData) {
        setFormData(doc.formData);
        if (doc.templateId) {
          setSelectedTemplate({ id: doc.templateId, name: doc.templateName || "Modelo" });
        }
        setEditingDocId(doc.id);
        setCurrentStep(0);
        navigate(openInCanvas ? "preview" : "editor");
      } else if (doc.draft?.formData) {
        setFormData(doc.draft.formData);
        setEditingDocId(null);
        setCurrentStep(doc.draft.currentStep ?? 0);
        if (doc.draft.selectedTemplate) {
          setSelectedTemplate(doc.draft.selectedTemplate);
          navigate(openInCanvas ? "preview" : "editor");
        } else {
          sessionStorage.setItem("kriou_template_category", "resume");
          navigate("templates");
        }
      } else {
        setEditingDocId(null);
        setCurrentStep(0);
        navigate(openInCanvas ? "preview" : "editor");
      }
    } else if (doc.type === "legal" || (doc.draft && doc.documentType && doc.type !== "resume")) {
      if (doc.draft) {
        const fallbackDocType = doc.documentType
          ? { id: doc.documentType, name: doc.documentTypeName || "Documento Jurídico" }
          : null;
        if (doc.draft.documentType || fallbackDocType) {
          setDocumentType(doc.draft.documentType || fallbackDocType);
        }
        if (doc.draft.selectedVariant) setSelectedVariant(doc.draft.selectedVariant);
        if (doc.draft.legalFormData) setLegalFormData(doc.draft.legalFormData);
        if (doc.draft.formData) setLegalFormData(doc.draft.formData); // compatibilidade com draft antigo
        if (doc.draft.disabledFields) setDisabledFields(doc.draft.disabledFields);
        setLegalStep(doc.draft.selectedVariant ? (doc.draft.legalStep ?? 1) : 0);
        setEditingDocId(null);
      } else if (doc.status === "finalizado" && doc.legalData) {
        setDocumentType({ id: doc.documentType, name: doc.documentTypeName || "Documento" });
        setSelectedVariant(doc.variantId || doc.variant || null);
        setLegalFormData(doc.legalData);
        setDisabledFields(doc.legalData?._disabledFields || {});
        setLegalStep(1);
        setEditingDocId(doc.id);
      } else {
        setLegalStep(0);
        setEditingDocId(null);
      }
      const hasKnownVariant = Boolean(doc.draft?.selectedVariant || doc.variantId || doc.variant);
      navigate(openInCanvas && hasKnownVariant ? "preview" : "legalEditor");
    }
  };

  const handleDeleteDocument = async (doc) => {
    const confirmed = await requestConfirm({
      title: "Excluir documento",
      message: `Deseja excluir "${doc.title}"? Esta ação não pode ser desfeita.`,
      confirmLabel: "Excluir",
      cancelLabel: "Cancelar",
      danger: true,
    });
    if (!confirmed) return;

    const updated = (userDocuments || []).filter((d) => d.id !== doc.id);
    setUserDocuments(updated);

    try {
      StorageService.saveDocuments(updated, userId);
      if (doc.status === "rascunho" && ["resume", "legal"].includes(doc.type)) {
        StorageService.clearDraft(userId, doc.type);
        const clearedCloudDraft = await DocumentService.clearDraft(userId, doc.type);
        if (!clearedCloudDraft) throw new Error("Não foi possível remover a cópia sincronizada do rascunho.");
      }
      if (!isLocalDraftDocument(doc)) {
        await DocumentService.remove(doc.id);
      }
      showToast.success("Documento excluído.");
    } catch (err) {
      console.error("[DashboardPage][ERRO] saveDocuments falhou apos delecao:", err.message);
      showToast.error("Documento removido da lista, mas pode não ter sido salvo no servidor.");
    }
  };

  const handleDownloadPDF = useCallback(async (doc) => {
    try {
      await DocumentAccessService.authorizeDownload(doc.id);

      if (doc.type === "resume") {
        const template = doc.templateId
          ? { id: doc.templateId, name: doc.templateName || "Modelo", color: doc.template?.color, accent: doc.template?.accent }
          : null;
        await generatePDF({ type: "GENERATE_RESUME", documentCode: doc.code, revision: doc.revision, formData: doc.formData, template });
      } else {
        const docType = { id: doc.documentType, name: doc.documentTypeName };
        await generatePDF({
          type: "GENERATE_LEGAL",
          documentCode: doc.code, revision: doc.revision,
          validationURL: doc.code ? getValidationURL(doc.code) : null,
          formData: doc.legalData,
          docType,
          disabledFields: {},
          variantId: doc.variantId,
        });
      }
    } catch (err) {
      console.error("[DashboardPage][ERRO] handleDownloadPDF:", err.message);
      showToast.error(err.message || "Erro ao gerar PDF. Tente novamente.");
    }
  }, [generatePDF]);

  const handlePrintPDF = useCallback(async (doc) => {
    try {
      await DocumentAccessService.authorizeDownload(doc.id);

      let arrayBuffer;
      if (doc.type === "resume") {
        const template = doc.templateId
          ? { id: doc.templateId, name: doc.templateName || "Modelo", color: doc.template?.color, accent: doc.template?.accent }
          : null;
        const { generateResumePDF } = await import("../utils/pdfGenerator");
        const pdf = generateResumePDF(doc.formData, template, { documentCode: doc.code, revision: doc.revision });
        arrayBuffer = pdf.output("arraybuffer");
      } else {
        const { generateLegalPDF } = await import("../utils/legalPdfGenerator");
        const docType = { id: doc.documentType, name: doc.documentTypeName };
        assertDocumentReadyForEmission({type:"GENERATE_LEGAL",formData:doc.legalData,docType,variantId:doc.variantId,documentCode:doc.code});
        const pdf = generateLegalPDF(doc.legalData, docType, {}, doc.variantId, { documentCode: doc.code, revision: doc.revision });
        arrayBuffer = pdf.output("arraybuffer");
      }

      const blob = new Blob([arrayBuffer], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const printWindow = window.open(url, "_blank");
      if (printWindow) {
        printWindow.onload = () => {
          printWindow.print();
          URL.revokeObjectURL(url);
        };
      } else {
        showToast.error("Popup bloqueado. Permita popups para imprimir.");
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error("[DashboardPage][ERRO] handlePrintPDF:", err.message);
      showToast.error("Erro ao gerar PDF para impressão.");
    }
  }, []);

  const handleArchiveDocument = async (doc) => {
    const newArchived = !doc.archived;
    const updated = (userDocuments || []).map((d) =>
      d.id === doc.id ? { ...d, archived: newArchived } : d
    );
    setUserDocuments(updated);
    StorageService.saveDocuments(updated, userId);
    try {
      await DocumentService.setArchived(doc.id, userId, newArchived);
    } catch (err) {
      console.error("[DashboardPage][ERRO] Falha ao sincronizar archive:", err.message);
    }
    showToast.success(newArchived ? "Documento arquivado." : "Documento restaurado.");
  };

  const openRenameDialog = (doc) => {
    setRenameDoc(doc);
    setRenameTitle(doc.title || "");
  };

  const closeRenameDialog = () => {
    setRenameDoc(null);
    setRenameTitle("");
  };

  const handleRenameDocument = async (event) => {
    event?.preventDefault();
    const nextTitle = renameTitle.trim();
    if (!renameDoc || !nextTitle) return;

    const updated = (userDocuments || []).map((d) =>
      d.id === renameDoc.id ? { ...d, title: nextTitle, updatedAt: new Date().toISOString() } : d
    );
    setUserDocuments(updated);
    StorageService.saveDocuments(updated, userId);

    try {
      if (!isLocalDraftDocument(renameDoc)) {
        await DocumentService.rename(renameDoc.id, userId, nextTitle);
      }
      showToast.success("Documento renomeado.");
      closeRenameDialog();
    } catch (err) {
      console.error("[DashboardPage][ERRO] Falha ao renomear:", err.message);
      showToast.error("Renomeado localmente, mas não sincronizou com o servidor.");
      closeRenameDialog();
    }
  };

  const handleDuplicateDocument = async (doc) => {
    const now = new Date();
    const dateLabel = now.toLocaleDateString("pt-BR", { day: "numeric", month: "short" });
    const copyTitle = `${doc.title || doc.documentTypeName || "Documento"} (Cópia)`;
    const docTypeKey = doc.documentType || doc.type || "documento";
    const copyCode = generateDocumentCode(userDocuments || [], docTypeKey);
    const duplicateDraft = doc.type === "resume"
      ? {
          formData: doc.formData || doc.draft?.formData || INITIAL_FORM_DATA,
          selectedTemplate: doc.templateId
            ? { id: doc.templateId, name: doc.templateName || "Modelo" }
            : doc.draft?.selectedTemplate || null,
          currentStep: 0,
        }
      : {
          documentType: doc.documentType
            ? { id: doc.documentType, name: doc.documentTypeName || "Documento" }
            : doc.draft?.documentType || null,
          selectedVariant: doc.variantId || doc.variant || doc.draft?.selectedVariant || null,
          legalFormData: doc.legalData || doc.draft?.legalFormData || doc.draft?.formData || {},
          disabledFields: doc.draft?.disabledFields || {},
          legalStep: 1,
        };

    const duplicate = {
      ...doc,
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 9),
      title: copyTitle,
      code: copyCode,
      status: "rascunho",
      paymentStatus: null,
      paymentId: null,
      paymentAmount: null,
      paidAt: null,
      paidIdentitySnapshot: null,
      sensitiveEditUsed: false,
      sensitiveEditUsedAt: null,
      sensitiveEditSummary: null,
      archived: false,
      date: dateLabel,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      draft: JSON.parse(JSON.stringify(duplicateDraft)),
      _duplicatedFrom: doc.id,
    };

    const insertLocalCopy = (copy) => {
      const updated = [copy, ...(userDocuments || [])];
      setUserDocuments(updated);
      StorageService.saveDocuments(updated, userId);
    };

    try {
      insertLocalCopy(duplicate);
      showToast.success("Documento copiado.");
    } catch (err) {
      console.error("[DashboardPage][ERRO] Falha ao duplicar:", err.message);
      insertLocalCopy(duplicate);
      showToast.error("Cópia criada localmente, mas não sincronizou com o servidor.");
    }
  };

  const getUserName = () => {
    const name = profile?.nome || formData.nome;
    return name ? name.split(" ")[0] : "Usuário";
  };

  const getGreeting = () => {
    const h = new Date().getHours();
    if (h < 12) return "Bom dia";
    if (h < 18) return "Boa tarde";
    return "Boa noite";
  };

  const activeTabLabel = tabs.find(t => t.id === activeTab)?.label || "documentos";
  const paidCount = allDocs.filter(isDocumentPaid).length;
  const pendingPaymentCount = allDocs.filter(isDocumentPaymentPending).length;
  const draftCount = allDocs.filter(isLocalDraftDocument).length;
  const logoTitle = (
    <span className="font-display text-2xl font-black tracking-tight">
      <span className="text-coral">Kriou</span>{" "}
      <span className="text-text">Docs</span>
    </span>
  );

  return (
    <div style={{ minHeight: "100vh", background: "var(--navy)", display: "flex", flexDirection: "column" }}>

      <AppNavbar
        title={logoTitle}
        mobileTitle="Kriou Docs"
        rightAction={
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            {profile?.role === "admin" && (
            <button
              onClick={() => navigate("admin")}
              aria-label="Painel Administrador"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                minHeight: 40,
                padding: "8px 14px",
                borderRadius: 10,
                background: "rgba(20,184,166,0.12)",
                border: "1px solid rgba(20,184,166,0.28)",
                cursor: "pointer",
                color: "var(--teal)",
                fontFamily: "var(--font-body)",
                fontWeight: 700,
                fontSize: "0.78rem",
                transition: "all 0.2s ease",
              }}
            >
              <Icon name="Shield" className="w-4 h-4" />
              <span>Painel Admin</span>
            </button>
            )}
            <button
              onClick={() => navigate("profile")}
              aria-label="Perfil"
              style={{
                minWidth: 44,
                minHeight: 44,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 12,
                background: "transparent",
                border: "none",
                cursor: "pointer",
                color: "var(--text-muted)",
                transition: "all 0.2s ease",
              }}
              className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--coral)]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--navy)]"
              onMouseEnter={(e) => { e.currentTarget.style.color = "var(--text)"; e.currentTarget.style.background = "var(--surface-2)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-muted)"; e.currentTarget.style.background = "transparent"; }}
            >
              <Icon name="User" className="w-5 h-5" />
            </button>
            <button
              onClick={logout}
              aria-label="Sair"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                minWidth: 44,
                minHeight: 44,
                padding: "8px 14px",
                borderRadius: 10,
                background: "transparent",
                border: "none",
                cursor: "pointer",
                color: "var(--text-muted)",
                fontFamily: "var(--font-body)",
                fontWeight: 600,
                fontSize: "0.8125rem",
                transition: "all 0.2s ease",
              }}
              className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--coral)]/60"
              onMouseEnter={(e) => { e.currentTarget.style.color = "var(--coral)"; e.currentTarget.style.background = "var(--surface-2)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-muted)"; e.currentTarget.style.background = "transparent"; }}
            >
              <Icon name="LogOut" className="w-4 h-4" />
              <span style={{ display: "none" }} className="sm-dashboard-inline">Sair</span>
            </button>
          </div>
        }
      />

      {/* Global responsive style */}
      <style>{`.sm-dashboard-inline{display:inline!important}@media(max-width:639px){.sm-dashboard-inline{display:none!important}}`}</style>

      <main style={{ display: "flex", flexDirection: "column", flex: 1, width: "100%", maxWidth: 1024, margin: "0 auto", padding: "24px 16px calc(32px + env(safe-area-inset-bottom, 0px))" }}>

        {/* ─── Welcome Section ─── */}
        <section style={{ order: -2, marginBottom: 40 }}>
          <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
            <div>
              <p style={{
                fontFamily: "var(--font-body)",
                fontSize: "0.6875rem",
                fontWeight: 600,
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                color: "var(--text-muted)",
                margin: "0 0 6px",
              }}>
                {getGreeting()}
              </p>
              <h1 style={{
                fontFamily: "var(--font-display)",
                fontSize: "clamp(1.625rem, 4vw, 2.25rem)",
                fontWeight: 800,
                color: "var(--text)",
                margin: 0,
                letterSpacing: "-0.025em",
                lineHeight: 1.15,
              }}>
                Olá,{" "}
                <span style={{ color: "var(--coral)" }}>
                  {getUserName()}
                </span>
              </h1>
              <p style={{
                fontFamily: "var(--font-body)",
                fontSize: "0.875rem",
                color: "var(--text-dim)",
                margin: "8px 0 0",
                lineHeight: 1.5,
              }}>
                {allDocs.length === 0
                  ? "Crie seu primeiro documento profissional."
                  : `${allDocs.length} documento${allDocs.length !== 1 ? "s" : ""} no seu workspace`}
              </p>
            </div>

            {allDocs.length > 0 && (
              <div style={{ display: "flex", alignItems: "stretch", gap: 10, flexWrap: "wrap" }}>
                <StatTile
                  value={paidCount}
                  label={`pago${paidCount !== 1 ? "s" : ""}`}
                  accent="var(--success)"
                  glow="rgba(20,184,166,0.45)"
                  active={statusFilter === "pagos"}
                  onClick={() => setStatusFilter((prev) => prev === "pagos" ? "todos" : "pagos")}
                />
                <StatTile
                  value={pendingPaymentCount}
                  label={`pendente${pendingPaymentCount !== 1 ? "s" : ""}`}
                  accent="var(--gold)"
                  glow="rgba(212,175,55,0.40)"
                  active={statusFilter === "pagamento_pendente"}
                  onClick={() => setStatusFilter((prev) => prev === "pagamento_pendente" ? "todos" : "pagamento_pendente")}
                />
                <StatTile
                  value={draftCount}
                  label={`rascunho${draftCount !== 1 ? "s" : ""}`}
                  accent="var(--coral)"
                  glow="rgba(244,63,94,0.35)"
                  active={statusFilter === "rascunhos"}
                  onClick={() => setStatusFilter((prev) => prev === "rascunhos" ? "todos" : "rascunhos")}
                />
              </div>
            )}
          </div>
        </section>

        {/* ─── Contrato Personalizado CTA ─── */}
        <section style={{ marginBottom: 24 }}>
          <style>{`
            .wa-cta {
              display: flex; align-items: center; gap: 16;
              padding: 16px 18px; border-radius: 16px;
              background: linear-gradient(135deg, rgba(37,211,102,0.10) 0%, rgba(37,211,102,0.03) 100%);
              border: 1.5px solid rgba(37,211,102,0.20);
              text-decoration: none; transition: all 0.25s ease; cursor: pointer;
            }
            .wa-cta:active { transform: scale(0.99); }
            @media (max-width: 480px) {
              .wa-cta { flex-direction: column; align-items: flex-start; gap: 12px; padding: 16px; }
              .wa-cta-btn { width: 100% !important; justify-content: center !important; }
            }
          `}</style>
          <a
            href="https://wa.me/5591986450659?text=Ol%C3%A1!%20Gostaria%20de%20solicitar%20um%20contrato%20personalizado."
            target="_blank"
            rel="noopener noreferrer"
            className="wa-cta"
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = "rgba(37,211,102,0.40)";
              e.currentTarget.style.boxShadow = "0 8px 32px rgba(37,211,102,0.10)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = "rgba(37,211,102,0.20)";
              e.currentTarget.style.boxShadow = "none";
            }}
          >
            <div style={{
              display: "flex", alignItems: "center", gap: 14, flex: 1, minWidth: 0,
            }}>
              <div style={{
                width: 44, height: 44, borderRadius: 12, flexShrink: 0,
                background: "rgba(37,211,102,0.15)", border: "1.5px solid rgba(37,211,102,0.25)",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                <Icon name="WhatsApp" className="w-5 h-5" style={{ color: "#25D366" }} />
              </div>
              <div style={{ minWidth: 0 }}>
                <h3 style={{
                  fontFamily: "var(--font-display)", fontSize: 15, fontWeight: 700,
                  color: "var(--text)", margin: "0 0 3px", letterSpacing: "-0.02em",
                }}>
                  Precisa de um contrato personalizado?
                </h3>
                <p style={{
                  fontFamily: "var(--font-body)", fontSize: 12,
                  color: "var(--text-dim)", margin: 0, lineHeight: 1.5,
                }}>
                  Receba um documento sob medida via WhatsApp.
                </p>
              </div>
            </div>
            <div className="wa-cta-btn" style={{
              display: "flex", alignItems: "center", gap: 6, padding: "10px 16px",
              borderRadius: 12, background: "#25D366", color: "#fff",
              fontFamily: "var(--font-body)", fontWeight: 700,
              fontSize: 13, whiteSpace: "nowrap", flexShrink: 0, border: "none",
            }}>
              <Icon name="WhatsApp" className="w-4 h-4" />
              Falar no WhatsApp
            </div>
          </a>
        </section>

        {/* ─── Command Bar ─── */}
        <section style={{ order: -1, marginBottom: 32 }}>
          <div style={{
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}>
            {/* Search row */}
            <div style={{
              position: "relative",
              width: "100%",
            }}>
              <Icon name="Search" style={{
                position: "absolute",
                left: 16,
                top: "50%",
                transform: "translateY(-50%)",
                width: 18,
                height: 18,
                color: "var(--text-muted)",
                opacity: 0.6,
                pointerEvents: "none",
              }} />
              <input
                type="text"
                placeholder="Buscar por nome, CPF, RG ou código..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  width: "100%",
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  borderRadius: 16,
                  padding: "14px 16px 14px 48px",
                  fontSize: "1rem", /* 16px previne zoom no iOS */
                  fontFamily: "var(--font-body)",
                  fontWeight: 500,
                  color: "var(--text)",
                  outline: "none",
                  boxSizing: "border-box",
                  transition: "all 0.25s ease",
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = "var(--coral)";
                  e.currentTarget.style.boxShadow = "0 0 0 3px color-mix(in srgb, var(--coral) 10%, transparent)";
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = "var(--border)";
                  e.currentTarget.style.boxShadow = "none";
                }}
              />
            </div>

            {/* Action buttons row */}
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button
                onClick={handleCreateLegalDocument}
                style={{
                  flex: "1 1 220px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 10,
                  minWidth: 44,
                  minHeight: 50,
                  padding: "13px 22px",
                  borderRadius: 14,
                  border: "none",
                  cursor: "pointer",
                  background: "var(--coral-gradient)",
                  color: "#fff",
                  fontFamily: "var(--font-body)",
                  fontWeight: 800,
                  fontSize: "0.9rem",
                  letterSpacing: "-0.005em",
                  transition: "all 0.22s cubic-bezier(0.4, 0, 0.2, 1)",
                  boxShadow: "0 1px 3px rgba(31,50,40,0.12)",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = "translateY(-1px)";
                  e.currentTarget.style.boxShadow = "0 4px 14px rgba(31,50,40,0.14)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = "translateY(0)";
                  e.currentTarget.style.boxShadow = "0 1px 3px rgba(31,50,40,0.12)";
                }}
              >
                <Icon name="FileText" className="w-4 h-4" />
                Criar documento jurídico
              </button>
              <button
                onClick={handleCreateResume}
                style={{
                  flex: "1 1 180px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 10,
                  minWidth: 44,
                  minHeight: 50,
                  padding: "13px 22px",
                  borderRadius: 14,
                  border: "1.5px solid var(--border)",
                  cursor: "pointer",
                  background: "var(--surface)",
                  color: "var(--text)",
                  fontFamily: "var(--font-body)",
                  fontWeight: 700,
                  fontSize: "0.875rem",
                  letterSpacing: "-0.005em",
                  transition: "all 0.22s cubic-bezier(0.4, 0, 0.2, 1)",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = "var(--surface-2)";
                  e.currentTarget.style.borderColor = "var(--border-hover)";
                  e.currentTarget.style.transform = "translateY(-1px)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = "var(--surface)";
                  e.currentTarget.style.borderColor = "var(--border)";
                  e.currentTarget.style.transform = "translateY(0)";
                }}
              >
                <Icon name="User" className="w-4 h-4" />
                Novo Currículo
              </button>
              {profile?.role === "admin" && <button
                onClick={() => navigate("admin")}
                style={{
                  flex: "0 1 auto",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  minWidth: 44,
                  minHeight: 50,
                  padding: "13px 20px",
                  borderRadius: 14,
                  border: "1.5px solid rgba(16,185,129,0.35)",
                  cursor: "pointer",
                  background: "rgba(16,185,129,0.10)",
                  color: "var(--teal)",
                  fontFamily: "var(--font-body)",
                  fontWeight: 800,
                  fontSize: "0.875rem",
                  transition: "all 0.22s ease",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = "rgba(16,185,129,0.18)";
                  e.currentTarget.style.transform = "translateY(-1px)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = "rgba(16,185,129,0.10)";
                  e.currentTarget.style.transform = "translateY(0)";
                }}
              >
                <Icon name="Sliders" className="w-4 h-4" />
                Estúdio Admin & Canvas
              </button>}
            </div>
          </div>

          {/* Filters */}
          {allDocs.length > 0 && (
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: 10,
              marginTop: 10,
            }}>
              <label style={{ display: "grid", gap: 6 }}>
                <span style={{ fontSize: 11, fontWeight: 800, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                  Arquivo
                </span>
                <select
                  value={archiveFilter}
                  onChange={(e) => setArchiveFilter(e.target.value)}
                  style={{
                    width: "100%",
                    minHeight: 44,
                    borderRadius: 12,
                    border: "1px solid var(--border)",
                    background: "var(--surface)",
                    color: "var(--text)",
                    padding: "0 12px",
                    fontFamily: "var(--font-body)",
                    fontWeight: 700,
                  }}
                >
                  <option value="ativos">Ativos</option>
                  <option value="arquivados">Arquivados ({allDocs.filter(d => d.archived).length})</option>
                  <option value="todos">Todos</option>
                </select>
              </label>

              <label style={{ display: "grid", gap: 6 }}>
                <span style={{ fontSize: 11, fontWeight: 800, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                  Status
                </span>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  style={{
                    width: "100%",
                    minHeight: 44,
                    borderRadius: 12,
                    border: "1px solid var(--border)",
                    background: "var(--surface)",
                    color: "var(--text)",
                    padding: "0 12px",
                    fontFamily: "var(--font-body)",
                    fontWeight: 700,
                  }}
                >
                  <option value="todos">Todos</option>
                  <option value="pagos">Pagos</option>
                  <option value="pagamento_pendente">Pagamento pendente</option>
                  <option value="nao_pagos">Não pagos</option>
                  <option value="rascunhos">Rascunhos</option>
                </select>
              </label>

              <label style={{ display: "grid", gap: 6 }}>
                <span style={{ fontSize: 11, fontWeight: 800, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                  Ordenar
                </span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  style={{
                    width: "100%",
                    minHeight: 44,
                    borderRadius: 12,
                    border: "1px solid var(--border)",
                    background: "var(--surface)",
                    color: "var(--text)",
                    padding: "0 12px",
                    fontFamily: "var(--font-body)",
                    fontWeight: 700,
                  }}
                >
                  <option value="recentes">Mais recentes</option>
                  <option value="antigos">Mais antigos</option>
                  <option value="titulo">Titulo</option>
                  <option value="tipo">Tipo</option>
                </select>
              </label>
            </div>
          )}
        </section>

        {/* ─── Tabs ─── */}
        {allDocs.length > 0 && (
          <nav aria-label="Filtrar documentos" className="tab-scroll" style={{ marginBottom: 24 }}>
            {visibleTabs.map((tab) => {
              const countBase = allDocs
                .filter((d) => archiveFilter === "ativos" ? !d.archived : archiveFilter === "arquivados" ? d.archived : true)
                .filter((d) => matchesDocumentPaymentFilter(d, statusFilter));
              const count = tab.id === "todos" ? countBase.length :
                tab.filterType === "type" ? countBase.filter(d => d.type === tab.id).length :
                tab.filterType === "documentType" ? countBase.filter(d => d.documentType === tab.id).length :
                0;
              if (count === 0 && tab.id !== "todos") return null;
              const isActive = activeTab === tab.id;

              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 7,
                    minWidth: 44,
                    minHeight: 44,
                    padding: "10px 18px",
                    borderRadius: 14,
                    border: isActive ? "none" : "1px solid transparent",
                    cursor: "pointer",
                    background: isActive ? "var(--coral)" : "var(--surface)",
                    color: isActive ? "#fff" : "var(--text-muted)",
                    fontFamily: "var(--font-body)",
                    fontWeight: isActive ? 700 : 600,
                    fontSize: "0.8125rem",
                    letterSpacing: "-0.005em",
                    transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
                    boxShadow: isActive ? "0 1px 3px rgba(31,50,40,0.10)" : "none",
                  }}
                  className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--coral)]/60"
                  onMouseEnter={(e) => {
                    if (!isActive) {
                      e.currentTarget.style.background = "var(--surface-2)";
                      e.currentTarget.style.color = "var(--text)";
                      e.currentTarget.style.borderColor = "var(--border)";
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isActive) {
                      e.currentTarget.style.background = "var(--surface)";
                      e.currentTarget.style.color = "var(--text-muted)";
                      e.currentTarget.style.borderColor = "transparent";
                    }
                  }}
                >
                  <Icon name={tab.icon} className="w-3.5 h-3.5" />
                  {tab.label}
                  <span style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    minWidth: 22,
                    height: 22,
                    padding: "0 6px",
                    borderRadius: 8,
                    background: isActive ? "rgba(255,255,255,0.2)" : "var(--surface-3)",
                    color: isActive ? "#fff" : "var(--text-muted)",
                    fontFamily: "var(--font-display)",
                    fontWeight: 800,
                    fontSize: "0.6875rem",
                    lineHeight: 1,
                  }}>
                    {count}
                  </span>
                </button>
              );
            })}
          </nav>
        )}

        {/* ─── Content ─── */}
        {isLoading ? (
          <div>
            <section style={{ marginBottom: 32 }}>
              <Skeleton width={80} height={12} borderRadius={6} />
              <Skeleton width={200} height={32} borderRadius={10} delay={0.05} style={{ marginTop: 8 }} />
              <Skeleton width={160} height={14} delay={0.1} style={{ marginTop: 6 }} />
            </section>
            <section style={{ marginBottom: 28 }}>
              <Skeleton height={52} borderRadius={16} delay={0.12} />
            </section>
            <section style={{ marginBottom: 28 }}>
              <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} width={100} height={36} borderRadius={100} delay={i * 0.04} />
                ))}
              </div>
            </section>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 16 }}>
              {Array.from({ length: 4 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          </div>
        ) : filteredDocs.length > 0 ? (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))",
              gap: 16,
              alignItems: "stretch",
            }}
          >
            {filteredDocs.map((doc, index) => (
              <div key={doc.id} style={{ display: "flex", flexDirection: "column" }}>
                <DocumentCard
                  doc={doc}
                  onClick={() => handleEditDocument(doc, false)}
                  onOpenCanvas={() => handleEditDocument(doc, true)}
                  onDelete={() => handleDeleteDocument(doc)}
                  onDownload={handleDownloadPDF}
                  onPay={sendDocumentToCheckout}
                  onPrint={handlePrintPDF}
                  onArchive={handleArchiveDocument}
                  onRename={() => openRenameDialog(doc)}
                  onDuplicate={() => handleDuplicateDocument(doc)}
                  unlimitedAccess={profile?.role === "admin"}
                  animationDelay={index * 0.04}
                />
              </div>
            ))}
          </div>
        ) : (
          <div style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
            padding: "80px 20px",
          }}>
            <div style={{
              width: 80,
              height: 80,
              borderRadius: 22,
              background: "var(--surface-2)",
              border: "1px solid var(--border)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 28,
            }}>
              <Icon
                name={searchQuery.trim() ? "Search" : "FileText"}
                style={{ width: 34, height: 34, color: searchQuery.trim() ? "var(--text-muted)" : "var(--coral)" }}
              />
            </div>

            <h2 style={{
              fontFamily: "var(--font-display)",
              fontSize: "1.25rem",
              fontWeight: 700,
              color: "var(--text)",
              margin: "0 0 10px",
              letterSpacing: "-0.02em",
            }}>
              {allDocs.length > 0
                ? "Nenhum documento encontrado"
                : "Ainda não há documentos"}
            </h2>

            <p style={{
              fontFamily: "var(--font-body)",
              fontSize: "0.875rem",
              lineHeight: 1.7,
              color: "var(--text-muted)",
              maxWidth: 420,
              margin: "0 0 32px",
            }}>
              {searchQuery.trim()
                ? `Nenhum resultado para "${searchQuery}" em ${activeTabLabel.toLowerCase()}. Tente outro termo de busca ou limpe os filtros.`
                : allDocs.length > 0
                ? "Nenhum documento corresponde aos filtros selecionados no momento."
                : "Seu workspace está pronto. Crie seu primeiro currículo profissional ou documento jurídico agora mesmo."}
            </p>

            {allDocs.length > 0 ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setSearchQuery("");
                  setActiveTab("todos");
                  setStatusFilter("todos");
                  setArchiveFilter("ativos");
                }}
              >
                Limpar filtros
              </Button>
            ) : !searchQuery.trim() && (
              <div style={{ display: "flex", flexDirection: "column", gap: 12, width: "100%", maxWidth: 320 }}>
                <button
                  onClick={handleCreateResume}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 10,
                    minWidth: 44,
                    minHeight: 48,
                    padding: "14px 24px",
                    borderRadius: 14,
                    border: "none",
                    cursor: "pointer",
                    background: "var(--coral)",
                    color: "#fff",
                    fontFamily: "var(--font-body)",
                    fontWeight: 700,
                    fontSize: "0.9375rem",
                    letterSpacing: "-0.005em",
                    transition: "all 0.22s cubic-bezier(0.4, 0, 0.2, 1)",
                    boxShadow: "0 1px 3px rgba(31,50,40,0.12)",
                  }}
                  className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--coral)]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--navy)]"
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = "var(--coral-hover)";
                    e.currentTarget.style.transform = "translateY(-1px)";
                    e.currentTarget.style.boxShadow = "0 4px 14px rgba(31,50,40,0.14)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = "var(--coral)";
                    e.currentTarget.style.transform = "translateY(0)";
                    e.currentTarget.style.boxShadow = "0 1px 3px rgba(31,50,40,0.12)";
                  }}
                >
                  <Icon name="User" className="w-5 h-5" />
                  Criar Currículo
                </button>
                <button
                  onClick={handleCreateLegalDocument}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 10,
                    minWidth: 44,
                    minHeight: 48,
                    padding: "14px 24px",
                    borderRadius: 14,
                    border: "1.5px solid rgba(212,175,55,0.25)",
                    cursor: "pointer",
                    background: "transparent",
                    color: "var(--gold)",
                    fontFamily: "var(--font-body)",
                    fontWeight: 700,
                    fontSize: "0.9375rem",
                    letterSpacing: "-0.005em",
                    transition: "all 0.22s cubic-bezier(0.4, 0, 0.2, 1)",
                  }}
                  className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold)]/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--navy)]"
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = "rgba(212,175,55,0.08)";
                    e.currentTarget.style.borderColor = "rgba(212,175,55,0.5)";
                    e.currentTarget.style.boxShadow = "0 4px 20px rgba(212,175,55,0.12)";
                    e.currentTarget.style.transform = "translateY(-1px)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = "transparent";
                    e.currentTarget.style.borderColor = "rgba(212,175,55,0.25)";
                    e.currentTarget.style.boxShadow = "none";
                    e.currentTarget.style.transform = "translateY(0)";
                  }}
                >
                  <Icon name="FileText" className="w-5 h-5" />
                  Criar Documento Jurídico
                </button>
              </div>
            )}

            {searchQuery.trim() && (
              <button
                onClick={() => {
                  setSearchQuery("");
                  setActiveTab("todos");
                  setArchiveFilter("ativos");
                  setStatusFilter("todos");
                  setSortBy("recentes");
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  minWidth: 44,
                  minHeight: 44,
                  padding: "11px 22px",
                  borderRadius: 14,
                  border: "1px solid var(--border)",
                  cursor: "pointer",
                  background: "var(--surface-2)",
                  color: "var(--text-dim)",
                  fontFamily: "var(--font-body)",
                  fontWeight: 600,
                  fontSize: "0.875rem",
                  letterSpacing: "-0.005em",
                  transition: "all 0.2s ease",
                }}
                className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--coral)]/60"
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = "var(--surface-3)";
                  e.currentTarget.style.color = "var(--text)";
                  e.currentTarget.style.borderColor = "var(--border-hover)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = "var(--surface-2)";
                  e.currentTarget.style.color = "var(--text-dim)";
                  e.currentTarget.style.borderColor = "var(--border)";
                }}
              >
                <Icon name="ChevronLeft" className="w-4 h-4" />
                Limpar filtros
              </button>
            )}
          </div>
        )}
      </main>

      {renameDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Renomear documento"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 80,
            background: "rgba(22,31,27,0.46)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
          }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeRenameDialog();
          }}
        >
          <form
            onSubmit={handleRenameDocument}
            className="surface-card animate-scale-in"
            style={{
              width: "100%",
              maxWidth: 440,
              padding: 24,
              borderRadius: 18,
              boxShadow: "0 18px 56px rgba(32,44,39,0.18)",
            }}
          >
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 14, marginBottom: 18 }}>
              <div>
                <p style={{ margin: "0 0 6px", fontSize: 11, fontWeight: 800, color: "var(--gold)", textTransform: "uppercase", letterSpacing: "0.12em" }}>
                  Documento
                </p>
                <h2 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 900, color: "var(--text)" }}>
                  Renomear arquivo
                </h2>
              </div>
              <button
                type="button"
                onClick={closeRenameDialog}
                aria-label="Fechar"
                className="btn-icon"
              >
                <Icon name="X" className="w-5 h-5" />
              </button>
            </div>

            <label style={{ display: "grid", gap: 8 }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: "var(--text-dim)" }}>
                Novo nome
              </span>
              <input
                autoFocus
                value={renameTitle}
                onChange={(e) => setRenameTitle(e.target.value)}
                className="input-field"
                style={{ fontSize: 16 }}
              />
            </label>

            <div style={{ display: "flex", gap: 10, marginTop: 22 }}>
              <button type="button" onClick={closeRenameDialog} className="btn-secondary" style={{ flex: 1 }}>
                Cancelar
              </button>
              <button type="submit" className="btn-primary" style={{ flex: 1 }} disabled={!renameTitle.trim()}>
                Salvar nome
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        {...confirmState}
        onConfirm={handleConfirm}
        onCancel={handleCancel}
      />
    </div>
  );
};

const StatTile = ({ value, label, accent, glow, active = false, onClick }) => (
  <button
    type="button"
    aria-pressed={active}
    onClick={onClick}
    className="bento-stat"
    style={{
      "--stat-accent": accent,
      display: "flex",
      alignItems: "center",
      gap: 10,
      padding: "10px 16px",
      borderRadius: 14,
      background: active ? "var(--surface-2)" : "var(--surface)",
      border: active ? `1.5px solid ${accent}` : "1px solid var(--border)",
      cursor: onClick ? "pointer" : "default",
      transition: "all 0.18s ease",
    }}
  >
    <span
      style={{
        width: 8,
        height: 8,
        borderRadius: "50%",
        background: accent,
        boxShadow: `0 0 8px ${glow}`,
        flexShrink: 0,
      }}
    />
    <span
      style={{
        fontFamily: "var(--font-display)",
        fontSize: "1rem",
        fontWeight: 800,
        color: "var(--text)",
        letterSpacing: "-0.02em",
        lineHeight: 1,
      }}
    >
      {value}
    </span>
    <span
      style={{
        fontFamily: "var(--font-body)",
        fontSize: "0.75rem",
        fontWeight: 600,
        color: "var(--text-dim)",
      }}
    >
      {label}
    </span>
  </button>
);

export default DashboardPage;
