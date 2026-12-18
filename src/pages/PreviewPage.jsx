import DocumentWorkspaceStyles from "../components/DocumentWorkspaceStyles";
import React, { useState } from "react";
import { useApp } from "../context/AppContext";
import { Icon } from "../components/Icons";
import { Button, AppNavbar, Card } from "../components/UI";
import { prepareDocumentEdit } from "../domain/documents/prepareEdit";
import DocumentAssistantPanel from "../components/DocumentAssistantPanel";
import DocumentTasksPanel from "../components/DocumentTasksPanel";
import DocumentReviewPanel from "../components/DocumentReviewPanel";
import ReusableClientData from "../components/ReusableClientData";
import { reviewDocument, documentFieldsFingerprint } from "../domain/documents/review";
import DocumentHistoryPanel from "../components/DocumentHistoryPanel";
import { DocumentHistoryService } from "../services/DocumentHistoryService";
import { DocumentAccessService } from "../services/DocumentAccessService";
import { DocumentService } from "../services/DocumentService";
import { DocumentCanvas } from "../components/DocumentCanvas";
import { getDocumentBody, getDocumentById } from "../data/legalDocuments";
import { usePDF } from "../hooks/usePDF";
import { downloadLegalDocx } from "../utils/legalDocxGenerator";
import { shareDocumentViaWhatsApp } from "../utils/whatsappShare";
import { getValidationURL } from "../utils/documentHash";
import showToast from "../utils/toast";

const SidebarSection = ({ title, children }) => (
  <div style={{ marginBottom: 20 }}>
    <div style={{
      fontSize: 10,
      fontWeight: 800,
      textTransform: "uppercase",
      letterSpacing: "1.6px",
      color: "var(--text-muted)",
      marginBottom: 8,
      fontFamily: "var(--font-display)",
    }}>
      {title}
    </div>
    <div style={{
      width: 32,
      height: 2,
      background: "var(--gold)",
      opacity: 0.3,
      marginBottom: 10,
    }} />
    {children}
  </div>
);

const MainSectionHeader = ({ title }) => (
  <div style={{ marginBottom: 14 }}>
    <div style={{
      fontSize: 11,
      fontWeight: 800,
      textTransform: "uppercase",
      letterSpacing: "1.8px",
      color: "var(--coral)",
      marginBottom: 6,
      fontFamily: "var(--font-display)",
    }}>
      {title}
    </div>
    <div style={{
      width: 48,
      height: 2,
      background: "var(--coral)",
      opacity: 0.25,
    }} />
  </div>
);

const PreviewPage = () => {
  const {
    navigate,
    goBack,
    formData,
    documentType,
    selectedVariant,
    legalFormData,
    setLegalFormData,
    disabledFields,
    selectedTemplate,
    saveDocument,
    updateDocument,
    editingDocId,
    setEditingDocId,
    userDocuments, setUserDocuments, setFormData, userId,
  } = useApp();
  const { generatePDF, generatePDFBlob } = usePDF();
  const [isSavingPdf, setIsSavingPdf] = useState(false);
  const [savedDocument, setSavedDocument] = useState(null);

  const isLegalDocument = !!documentType;
  const fullLegalDoc = isLegalDocument ? (legalFormData._templateSnapshot || getDocumentById(documentType?.id) || documentType) : null;

  const hasExperiencias = formData.experiencias?.some((exp) => exp.empresa);
  const hasFormacoes = formData.formacoes?.some((f) => f.instituicao);
  const hasHabilidades = formData.habilidades?.length > 0;
  const hasIdiomas = formData.idiomas?.some((i) => i.idioma);
  const hasCursos = formData.cursos && formData.cursos.trim().length > 0;

  const getInitials = (name) => {
    if (!name) return "?";
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  };

  const currentSaved = savedDocument || (userDocuments || []).find(doc => doc.id === editingDocId);
  const content = isLegalDocument ? {
    ...legalFormData,
    title: legalFormData.title || fullLegalDoc?.name || "Documento Jurídico",
    _templateSnapshot: legalFormData._templateSnapshot || fullLegalDoc,
    _disabledFields: disabledFields || {},
  } : { ...formData, title: formData.nome || "Currículo Profissional" };
  const savedContent = isLegalDocument ? currentSaved?.legalData : currentSaved?.formData;
  const hasPendingChanges = !currentSaved || JSON.stringify(content) !== JSON.stringify(savedContent);
  const handleSave = async () => {
    setIsSavingPdf(true);
    try {
      const options = editingDocId ? await prepareDocumentEdit(currentSaved, content, { legal: isLegalDocument, documentType: fullLegalDoc?.id }) : {};
      if (options === null) return;
      const saved = editingDocId
        ? await updateDocument(editingDocId, content, { status: "finalizado", ...options })
        : await saveDocument(content, { status: "finalizado" });
      if (!saved?.id) throw new Error("O servidor não confirmou o salvamento.");
      setSavedDocument(saved); setEditingDocId(saved.id);
      showToast.success("Documento salvo. Você já pode baixar esta versão.");
    } catch (err) { showToast.error(err.message || "Não foi possível salvar o documento."); }
    finally { setIsSavingPdf(false); }
  };
  const handleFinalize = async () => {
    if (hasReviewErrors) { showToast.error("Corrija as pendências da revisão antes de emitir."); return; }
    if (!currentSaved?.id || hasPendingChanges) { showToast.info("Salve as alterações antes de baixar o PDF."); return; }
    setIsSavingPdf(true);
    try {
      try { await DocumentAccessService.authorizeDownload(currentSaved.id); }
      catch { setEditingDocId(currentSaved.id); navigate("checkout"); showToast.info("Conclua a liberação deste documento para baixar o PDF."); return; }
      await generatePDF(isLegalDocument ? {
        type: "GENERATE_LEGAL", formData: currentSaved.legalData, docType: currentSaved.legalData?._templateSnapshot || fullLegalDoc,
        disabledFields: currentSaved.legalData?._disabledFields || {}, variantId: currentSaved.variantId || selectedVariant,
        documentCode: currentSaved.code, revision: currentSaved.revision,
        validationURL: currentSaved.code ? getValidationURL(currentSaved.code) : null,
      } : { type: "GENERATE_RESUME", formData: currentSaved.formData, template: currentSaved.template || selectedTemplate, documentCode: currentSaved.code, revision: currentSaved.revision });
      showToast.success("PDF da versão salva gerado.");
    } catch (err) { showToast.error(err.message || "Não foi possível gerar o PDF."); }
    finally { setIsSavingPdf(false); }
  };
  const handleShareWhatsApp = async () => {
    if (hasReviewErrors) { showToast.error("Corrija as pendências da revisão antes de enviar."); return; }
    if (!currentSaved?.id || hasPendingChanges) { showToast.info("Salve as alterações antes de compartilhar."); return; }
    setIsSavingPdf(true);
    try {
      try { await DocumentAccessService.authorizeDownload(currentSaved.id); }
      catch { setEditingDocId(currentSaved.id); navigate("checkout"); showToast.info("Conclua a liberação deste documento para enviar o PDF."); return; }
      const pdfOptions = isLegalDocument ? {
        type: "GENERATE_LEGAL", formData: currentSaved.legalData, docType: currentSaved.legalData?._templateSnapshot || fullLegalDoc,
        disabledFields: currentSaved.legalData?._disabledFields || {}, variantId: currentSaved.variantId || selectedVariant,
        documentCode: currentSaved.code, revision: currentSaved.revision,
        validationURL: currentSaved.code ? getValidationURL(currentSaved.code) : null,
      } : { type: "GENERATE_RESUME", formData: currentSaved.formData, template: currentSaved.template || selectedTemplate, documentCode: currentSaved.code, revision: currentSaved.revision };
      let pdfBlob = null;
      let filename = "documento.pdf";
      if (typeof generatePDFBlob === "function") {
        const res = await generatePDFBlob(pdfOptions);
        pdfBlob = res?.blob || null;
        filename = res?.filename || filename;
      } else {
        await generatePDF(pdfOptions);
      }
      const outcome = await shareDocumentViaWhatsApp({
        title: currentSaved.title || fullLegalDoc?.name || "Documento",
        code: currentSaved.code,
        pdfBlob,
        filename,
      });
      if (outcome.mode === "desktop") {
        showToast.success("PDF baixado e WhatsApp aberto. Anexe o arquivo na conversa!");
      }
    } catch (err) { showToast.error(err.message || "Não foi possível compartilhar pelo WhatsApp."); }
    finally { setIsSavingPdf(false); }
  };
  const handleDownloadDocx = async () => {
    if (!isLegalDocument) return;
    if (hasReviewErrors) { showToast.error("Corrija as pendências da revisão antes de exportar."); return; }
    if (!currentSaved?.id || hasPendingChanges) { showToast.info("Salve as alterações antes de baixar o Word."); return; }
    setIsSavingPdf(true);
    try {
      try { await DocumentAccessService.authorizeDownload(currentSaved.id); }
      catch { setEditingDocId(currentSaved.id); navigate("checkout"); showToast.info("Conclua a liberação deste documento para baixar."); return; }
      const savedData = currentSaved.legalData || {};
      const savedDoc = savedData._templateSnapshot || fullLegalDoc;
      const savedBlocks = Array.isArray(savedData._customCanvasBlocks) && savedData._customCanvasBlocks.length > 0
        ? savedData._customCanvasBlocks
        : getDocumentBody(savedDoc?.id, currentSaved.variantId || selectedVariant, savedData, savedData._disabledFields || {}) || [];
      const docxSignatureAtRequest = savedData?._signatureAtRequestEnabled === "yes"
        ? {
            enabled: true,
            partyName: savedData._signatureAtRequestPartyName,
            partyRole: savedData._signatureAtRequestPartyRole,
            signerName: savedData._signatureAtRequestSignerName,
            signerCpf: savedData._signatureAtRequestSignerCpf,
            reason: savedData._signatureAtRequestReason,
          }
        : null;
      await downloadLegalDocx({
        blocks: savedBlocks,
        title: currentSaved.title || savedDoc?.name || "Documento Jurídico",
        legislation: savedData._customLegislation ?? savedDoc?.legislation,
        documentCode: currentSaved.code,
        revision: currentSaved.revision,
        signatureLayout: savedData?._signatureLayout || "standard",
        signatureAtRequest: docxSignatureAtRequest,
      });
      showToast.success("Arquivo Word (.docx) exportado!");
    } catch (err) { showToast.error(err.message || "Não foi possível gerar o arquivo Word."); }
    finally { setIsSavingPdf(false); }
  };
  const handleRestored = async () => {
    const doc = await DocumentService.fetchById(editingDocId);
    setSavedDocument(doc); setUserDocuments(previous => previous.map(item => item.id === doc.id ? doc : item));
    if (isLegalDocument) setLegalFormData(doc.legalData || {}); else setFormData(doc.formData || {});
    showToast.success("Conteúdo restaurado como nova versão.");
  };
  const historyDocument = currentSaved ? {
    id: currentSaved.id, title: currentSaved.title, revision: currentSaved.revision,
    updated_at: currentSaved.updatedAt, form_data: currentSaved.formData, legal_data: currentSaved.legalData,
    template_id: currentSaved.templateId, template_name: currentSaved.templateName,
    document_type: currentSaved.documentType, variant_id: currentSaved.variantId, variant_name: currentSaved.variantName,
  } : null;

  const editTarget = isLegalDocument ? "legalEditor" : "editor";
  const handleBackToEditor = () => {
    if (window.history.state?.page === "preview") goBack(editTarget);
    else navigate(editTarget, { replace: true });
  };

  const navbarTitle = isLegalDocument
    ? `Canvas — ${fullLegalDoc?.name || "Documento"}`
    : "Visualização do Currículo";

  const legalBlocks = isLegalDocument
    ? (Array.isArray(legalFormData?._customCanvasBlocks) && legalFormData._customCanvasBlocks.length > 0
        ? legalFormData._customCanvasBlocks
        : getDocumentBody(fullLegalDoc?.id, selectedVariant || fullLegalDoc?.defaultVariant, legalFormData, disabledFields) || [])
    : [];

  const previewSignatureAtRequest = legalFormData?._signatureAtRequestEnabled === "yes"
    ? {
        enabled: true,
        partyName: legalFormData._signatureAtRequestPartyName,
        partyRole: legalFormData._signatureAtRequestPartyRole,
        signerName: legalFormData._signatureAtRequestSignerName,
        signerCpf: legalFormData._signatureAtRequestSignerCpf,
        reason: legalFormData._signatureAtRequestReason,
      }
    : null;

  const reviewIssues = isLegalDocument ? reviewDocument({ data: legalFormData, template: fullLegalDoc, variantId: selectedVariant, blocks: legalBlocks, disabledFields }) : [];
  const hasReviewErrors = reviewIssues.some(issue => issue.severity === "error");

  return (
    <div style={{ minHeight: "100vh", background: "var(--navy)" }}>
      <DocumentWorkspaceStyles />
      <AppNavbar
        title={navbarTitle}
        leftAction={
          <button
            onClick={handleBackToEditor}
            aria-label="Voltar ao editor"
            className="kf"
            style={{
              background: "none",
              border: "none",
              color: "var(--text-dim)",
              cursor: "pointer",
              padding: 8,
              borderRadius: 10,
              minWidth: 44,
              minHeight: 44,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
            }}
          >
            <Icon name="ChevronLeft" className="w-5 h-5" />
          </button>
        }
        rightAction={
          <div style={{ display: "flex", gap: 6 }}>
            <Button variant="secondary" size="small" icon="Edit"
              className="preview-navbar-btn"
              onClick={handleBackToEditor}>
              <span>Campos</span>
            </Button>
            <Button variant="primary" size="small" icon="Download"
              className="preview-navbar-btn"
              disabled={isSavingPdf || hasPendingChanges || hasReviewErrors}
              onClick={handleFinalize}>
              <span>{isSavingPdf ? "Aguarde..." : "Baixar PDF salvo"}</span>
            </Button>
          </div>
        }
      />

      <div style={{maxWidth: 1050, margin: "16px auto", padding: "0 16px", display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap"}}>
        <Button variant="primary" disabled={isSavingPdf || !hasPendingChanges} onClick={handleSave}>Salvar alterações</Button>
        <span style={{fontSize: 12, color: "var(--text-muted)"}}>{hasPendingChanges ? "Há alterações não salvas" : `Versão salva · ${currentSaved?.code || ""}`}</span>
      </div>
      {isLegalDocument && <div style={{maxWidth: 1050, margin: "0 auto", padding: "0 16px"}}><DocumentReviewPanel issues={reviewIssues} /><ReusableClientData ownerId={userId} data={legalFormData} onChange={setLegalFormData} template={fullLegalDoc} /></div>}
      {historyDocument && <div style={{maxWidth:1050,margin:"0 auto",padding:"0 16px",color:"var(--text)"}}><DocumentAssistantPanel documentId={historyDocument.id} data={isLegalDocument?legalFormData:formData} onChange={isLegalDocument?setLegalFormData:setFormData} /></div>}
      {historyDocument && <div style={{maxWidth:1050,margin:"0 auto",padding:"0 16px",color:"var(--text)"}}><DocumentTasksPanel ownerId={userId} documentId={historyDocument.id} /></div>}
      {historyDocument && <details style={{maxWidth: 1050, margin: "16px auto", padding: 16, background: "var(--surface)", borderRadius: 12, color: "var(--text)"}}><summary>Histórico e restauração de versões</summary><DocumentHistoryPanel document={historyDocument} dirty={hasPendingChanges} onRestored={handleRestored} service={DocumentHistoryService} /></details>}
      <style>{`
        @media (max-width: 680px) {
          .preview-card-inner { flex-direction: column !important; }
          .preview-sidebar {
            width: 100% !important; min-width: unset !important;
            border-right: none !important;
            border-bottom: 1px solid var(--border) !important;
            padding: 24px 20px !important;
            flex-direction: row !important;
            flex-wrap: wrap;
            gap: 20px;
          }
          .preview-sidebar > * { min-width: 140px; flex: 1; }
          .preview-main { padding: 24px 20px !important; }
          .preview-bottom-actions { flex-direction: column !important; }
          .preview-bottom-actions > * { width: 100% !important; justify-content: center; }
          .preview-navbar-btn span { display: none !important; }
        }
      `}</style>
      {isLegalDocument ? (
        /* ── Legal document interactive Canvas ─────────────────────── */
        <div style={{ maxWidth: 880, margin: "24px auto", padding: "0 16px 80px" }}>
          <DocumentCanvas
            mode="document"
            blocks={legalBlocks}
            isCustomEdited={Boolean(legalFormData?._customCanvasBlocks?.length)}
            onChangeBlocks={(nextBlocks) =>
              setLegalFormData((prev) => ({ ...prev, _customCanvasBlocks: nextBlocks, _canvasFieldsFingerprint: documentFieldsFingerprint(prev) }))
            }
            onResetToGenerated={() =>
              setLegalFormData((prev) => ({ ...prev, _customCanvasBlocks: null }))
            }
            legislation={legalFormData?._customLegislation ?? fullLegalDoc?.legislation}
            onChangeLegislation={(val) =>
              setLegalFormData((prev) => ({ ...prev, _customLegislation: val }))
            }
            signatureLayout={legalFormData?._signatureLayout || "standard"}
            signatureAtRequest={previewSignatureAtRequest}
            documentCode={currentSaved?.code || ""}
          />

          <div className="preview-bottom-actions" style={{ display: "flex", justifyContent: "center", gap: 12, marginTop: 24, flexWrap: "wrap" }}>
            <Button variant="secondary" icon="Edit" onClick={handleBackToEditor}>
              Voltar aos Campos
            </Button>
            <Button variant="primary" icon="Download" disabled={isSavingPdf || hasPendingChanges || hasReviewErrors} onClick={handleFinalize}>
              {isSavingPdf ? "Aguarde..." : "Baixar PDF salvo"}
            </Button>
            <Button variant="secondary" icon="FileText" disabled={isSavingPdf || hasPendingChanges || hasReviewErrors} onClick={handleDownloadDocx}>
              Baixar Word (.docx)
            </Button>
            <Button variant="secondary" icon="ExternalLink" disabled={isSavingPdf || hasPendingChanges || hasReviewErrors} onClick={handleShareWhatsApp}>
              Enviar pelo WhatsApp
            </Button>
          </div>
        </div>
      ) : (
        /* ── Resume preview — two-column professional layout ────────── */
        <div style={{ maxWidth: 900, margin: "24px auto", padding: "0 16px 80px" }}>
          <Card style={{ padding: 0, overflow: "hidden" }}>
            <div className="preview-card-inner" style={{ display: "flex", minHeight: 600 }}>

              {/* ── Left Sidebar ──────────────────────────────── */}
              <div className="preview-sidebar" style={{
                width: 220,
                minWidth: 220,
                background: "var(--surface-2)",
                borderRight: "1px solid var(--border)",
                padding: "36px 24px",
                display: "flex",
                flexDirection: "column",
                gap: 0,
              }}>
                {/* Avatar monogram */}
                <div style={{
                  width: 56,
                  height: 56,
                  borderRadius: "50%",
                  background: "var(--coral)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 16,
                  alignSelf: "center",
                }}>
                  <span style={{
                    color: "#fff",
                    fontSize: 22,
                    fontWeight: 700,
                    fontFamily: "var(--font-display)",
                  }}>
                    {getInitials(formData.nome)}
                  </span>
                </div>

                {/* Name */}
                <div style={{ textAlign: "center", marginBottom: 20 }}>
                  <h2 style={{
                    fontSize: 16,
                    fontWeight: 800,
                    color: "var(--text)",
                    margin: "0 0 6px 0",
                    fontFamily: "var(--font-display)",
                    letterSpacing: "-0.015em",
                    lineHeight: 1.3,
                  }}>
                    {formData.nome || "Nome Completo"}
                  </h2>
                  <p style={{
                    fontSize: 9,
                    color: "var(--text-muted)",
                    margin: 0,
                    textTransform: "uppercase",
                    letterSpacing: "1.2px",
                    fontFamily: "var(--font-body)",
                    fontWeight: 600,
                  }}>
                    Currículo Profissional
                  </p>
                </div>

                {/* Divider */}
                <div style={{
                  width: "100%",
                  height: 1,
                  background: "var(--border)",
                  marginBottom: 20,
                }} />

                {/* Contact */}
                <SidebarSection title="Contato">
                  {formData.email && (
                    <div style={{
                      display: "flex", gap: 8, marginBottom: 6,
                      fontSize: 12, color: "var(--text-dim)", alignItems: "flex-start",
                    }}>
                      <Icon name="Mail" className="w-3.5 h-3.5" style={{
                        color: "var(--coral)", marginTop: 2, flexShrink: 0, opacity: 0.7,
                      }} />
                      <span style={{
                        wordBreak: "break-all", fontFamily: "var(--font-body)",
                      }}>
                        {formData.email}
                      </span>
                    </div>
                  )}
                  {formData.telefone && (
                    <div style={{
                      display: "flex", gap: 8, marginBottom: 6,
                      fontSize: 12, color: "var(--text-dim)", alignItems: "flex-start",
                    }}>
                      <Icon name="Phone" className="w-3.5 h-3.5" style={{
                        color: "var(--coral)", marginTop: 2, flexShrink: 0, opacity: 0.7,
                      }} />
                      <span style={{ fontFamily: "var(--font-body)" }}>
                        {formData.telefone}
                      </span>
                    </div>
                  )}
                  {formData.cidade && (
                    <div style={{
                      display: "flex", gap: 8, marginBottom: 6,
                      fontSize: 12, color: "var(--text-dim)", alignItems: "flex-start",
                    }}>
                      <Icon name="MapPin" className="w-3.5 h-3.5" style={{
                        color: "var(--coral)", marginTop: 2, flexShrink: 0, opacity: 0.7,
                      }} />
                      <span style={{ fontFamily: "var(--font-body)" }}>
                        {formData.cidade}
                      </span>
                    </div>
                  )}
                  {formData.linkedin && (
                    <div style={{
                      display: "flex", gap: 8, fontSize: 11,
                      color: "var(--text-muted)", alignItems: "flex-start",
                    }}>
                      <Icon name="Link" className="w-3.5 h-3.5" style={{
                        color: "var(--coral)", marginTop: 2, flexShrink: 0, opacity: 0.7,
                      }} />
                      <span style={{
                        wordBreak: "break-all", fontFamily: "var(--font-body)",
                      }}>
                        {formData.linkedin}
                      </span>
                    </div>
                  )}
                </SidebarSection>

                {/* Skills */}
                {hasHabilidades && (
                  <SidebarSection title="Habilidades">
                    <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                      {formData.habilidades.slice(0, 8).map((skill) => (
                        <div key={skill} style={{
                          fontSize: 12, color: "var(--text-dim)", paddingLeft: 10,
                          position: "relative", fontFamily: "var(--font-body)",
                        }}>
                          <span style={{
                            position: "absolute",
                            left: 0,
                            top: 7,
                            width: 4,
                            height: 4,
                            borderRadius: "50%",
                            background: "var(--gold)",
                            opacity: 0.6,
                          }} />
                          {skill}
                        </div>
                      ))}
                      {formData.habilidades.length > 8 && (
                        <span style={{
                          fontSize: 11, color: "var(--text-muted)", marginTop: 2,
                          fontFamily: "var(--font-body)",
                        }}>
                          +{formData.habilidades.length - 8} mais
                        </span>
                      )}
                    </div>
                  </SidebarSection>
                )}

                {/* Languages */}
                {hasIdiomas && (
                  <SidebarSection title="Idiomas">
                    <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                      {formData.idiomas.filter((i) => i.idioma).map((idioma, idx) => (
                        <div key={idx} style={{
                          fontSize: 12, color: "var(--text-dim)",
                          fontFamily: "var(--font-body)",
                        }}>
                          <strong style={{ color: "var(--text)" }}>{idioma.idioma}</strong>
                          <span style={{ color: "var(--text-muted)", fontSize: 11 }}>
                            {" "}— {idioma.nivel}
                          </span>
                        </div>
                      ))}
                    </div>
                  </SidebarSection>
                )}
              </div>

              {/* ── Main Content ─────────────────────────────── */}
              <div className="preview-main" style={{ flex: 1, padding: "36px 32px", background: "var(--surface" }}>
                {/* Objective */}
                {formData.objetivo && (
                  <div style={{ marginBottom: 32 }}>
                    <MainSectionHeader title="Resumo Profissional" />
                    <p style={{
                      fontSize: 14, lineHeight: 1.8, color: "var(--text-dim)",
                      margin: 0, fontFamily: "var(--font-body)",
                    }}>
                      {formData.objetivo}
                    </p>
                  </div>
                )}

                {/* Experience */}
                {hasExperiencias ? (
                  <div style={{ marginBottom: 32 }}>
                    <MainSectionHeader title="Experiência Profissional" />
                    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                      {formData.experiencias.filter((exp) => exp.empresa).map((exp, idx) => (
                        <div key={idx}>
                          <div style={{
                            display: "flex", justifyContent: "space-between",
                            alignItems: "baseline", marginBottom: 3,
                          }}>
                            <strong style={{
                              fontSize: 14, color: "var(--text)",
                              fontFamily: "var(--font-display)", fontWeight: 700,
                            }}>
                              {exp.cargo || "Cargo"}
                            </strong>
                            <span style={{
                              fontSize: 11, color: "var(--text-muted)", fontWeight: 500,
                              fontFamily: "var(--font-body)",
                            }}>
                              {exp.periodo}
                            </span>
                          </div>
                          <div style={{
                            fontSize: 13, color: "var(--teal)", fontWeight: 600,
                            marginBottom: 4, fontFamily: "var(--font-body)",
                          }}>
                            {exp.empresa}
                          </div>
                          {exp.descricao && (
                            <p style={{
                              fontSize: 13, color: "var(--text-dim)", lineHeight: 1.7,
                              margin: 0, fontFamily: "var(--font-body)",
                            }}>
                              {exp.descricao}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div style={{ marginBottom: 32 }}>
                    <MainSectionHeader title="Experiência Profissional" />
                    <p style={{
                      fontSize: 13, color: "var(--text-faint)", fontStyle: "italic",
                      margin: 0, fontFamily: "var(--font-body)",
                    }}>
                      Nenhuma experiência profissional adicionada
                    </p>
                  </div>
                )}

                {/* Education */}
                {hasFormacoes ? (
                  <div style={{ marginBottom: 32 }}>
                    <MainSectionHeader title="Formação Acadêmica" />
                    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                      {formData.formacoes.filter((f) => f.instituicao).map((edu, idx) => (
                        <div key={idx}>
                          <div style={{
                            display: "flex", justifyContent: "space-between",
                            alignItems: "baseline", marginBottom: 2,
                          }}>
                            <strong style={{
                              fontSize: 14, color: "var(--text)",
                              fontFamily: "var(--font-display)", fontWeight: 700,
                            }}>
                              {edu.curso || "Curso"}
                            </strong>
                            <span style={{
                              fontSize: 11, color: "var(--text-muted)", fontWeight: 500,
                              fontFamily: "var(--font-body)",
                            }}>
                              {edu.periodo}
                            </span>
                          </div>
                          <p style={{
                            fontSize: 13, color: "var(--text-dim)", margin: 0,
                            fontFamily: "var(--font-body)",
                          }}>
                            {edu.instituicao}{edu.status ? ` — ${edu.status}` : ""}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div style={{ marginBottom: 32 }}>
                    <MainSectionHeader title="Formação Acadêmica" />
                    <p style={{
                      fontSize: 13, color: "var(--text-faint)", fontStyle: "italic",
                      margin: 0, fontFamily: "var(--font-body)",
                    }}>
                      Nenhuma formação acadêmica adicionada
                    </p>
                  </div>
                )}

                {/* Courses */}
                {hasCursos && (
                  <div>
                    <MainSectionHeader title="Cursos e Certificações" />
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      {formData.cursos.split(/[\n,;]+/).filter(Boolean).map((item, idx) => (
                        <div key={idx} style={{
                          display: "flex", gap: 10, alignItems: "flex-start",
                        }}>
                          <div style={{
                            width: 5, height: 5, borderRadius: "50%",
                            background: "var(--teal)", opacity: 0.5,
                            marginTop: 7, flexShrink: 0,
                          }} />
                          <span style={{
                            fontSize: 13, color: "var(--text-dim)", lineHeight: 1.7,
                            fontFamily: "var(--font-body)",
                          }}>
                            {item.trim()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom branding */}
            <div style={{
              padding: "12px 44px",
              borderTop: "1px solid var(--border)",
              textAlign: "center",
              background: "var(--surface-2)",
            }}>
              <span style={{
                fontSize: 10,
                color: "var(--text-muted)",
                fontWeight: 600,
                letterSpacing: "0.1em",
                fontFamily: "var(--font-display)",
              }}>
                KRIOU DOCS
              </span>
            </div>
          </Card>

          <div className="preview-bottom-actions" style={{
            display: "flex", justifyContent: "center", gap: 12, marginTop: 20,
          }}>
            <Button variant="secondary" icon="Edit" onClick={handleBackToEditor}>
              Voltar e Editar
            </Button>
            <Button variant="primary" icon="Download" disabled={isSavingPdf || hasPendingChanges || hasReviewErrors} onClick={handleFinalize} style={{ padding: "12px 32px" }}>
              {isSavingPdf ? "Aguarde..." : "Baixar PDF salvo"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default PreviewPage;
