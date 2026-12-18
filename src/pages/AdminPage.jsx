import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useApp } from "../context/AppContext";
import { Icon } from "../components/Icons";
import { AppNavbar, Button } from "../components/UI";
import AdminClientHub from "../components/AdminClientHub";
import AdminRoute from "../components/AdminRoute";
import { DocumentCanvas } from "../components/DocumentCanvas";
import { TemplateSyncService } from "../services/TemplateSyncService";
import { TemplateService } from "../services/TemplateService";
import { DocumentService } from "../services/DocumentService";
import { AdminService } from "../services/AdminService";
import { matchesDocumentSearch } from "../domain/documents/dashboard";
import { getDocumentBody } from "../data/legalDocuments";
import { generateMockFormData } from "../utils/mockData";
import { INITIAL_FORM_DATA } from "../data/constants";
import { usePDF } from "../hooks/usePDF";
import StorageService from "../utils/storage";
import showToast from "../utils/toast";

const TABS = [
  { id: "clients", label: "Central de Clientes", icon: "Users" },
  { id: "templates", label: "Estúdio de Modelos (Canvas)", icon: "FileText" },
  { id: "documents", label: "Todos os Documentos", icon: "Layout" },
  { id: "overview", label: "Visão Geral & Usuários", icon: "Users" },
];

const FIELD_TYPES = [
  { value: "text", label: "Texto curto" },
  { value: "textarea", label: "Texto longo" },
  { value: "money", label: "Valor (R$)" },
  { value: "date", label: "Data" },
  { value: "cpf", label: "CPF" },
  { value: "phone", label: "Telefone" },
  { value: "email", label: "E-mail" },
  { value: "select", label: "Lista de opções" },
];

const AdminPage = () => {
  const {
    navigate,
    userId,
    userDocuments,
    setUserDocuments,
    setDocumentType,
    setSelectedVariant,
    setLegalFormData,
    setDisabledFields,
    setLegalStep,
    setFormData,
    setSelectedTemplate,
    setCurrentStep,
    setEditingDocId,
  } = useApp();

  const { generatePDF, isGenerating } = usePDF();
  const [draftRevision, setDraftRevision] = useState(0);
  const [modelBusy, setModelBusy] = useState(false);
  const [modelSyncError, setModelSyncError] = useState("");
  const [activeTab, setActiveTab] = useState("clients");

  // ─── Estado do Estúdio de Modelos ──────────────────────────────────────────
  const [allTemplates, setAllTemplates] = useState(() => TemplateService.getAllTemplates({includeDrafts: true}));
  const [selectedModelId, setSelectedModelId] = useState("compra-venda");
  const [editingModel, setEditingModel] = useState(() => TemplateService.getTemplateById("compra-venda", {includeDrafts: true}));
  const [activeVariantId, setActiveVariantId] = useState("imovel");
  const [studioSubTab, setStudioSubTab] = useState("canvas"); // "canvas" | "fields" | "settings"
  const [simulatePreview, setSimulatePreview] = useState(false);
  const [showAllInactiveModels, setShowAllInactiveModels] = useState(false);
  const [showNewModelModal, setShowNewModelModal] = useState(false);
  const [newModelForm, setNewModelForm] = useState({
    name: "",
    description: "",
    legislation: "Código Civil (Lei nº 10.406/2002)",
  });

  // ─── Estado do Gerenciador Global de Documentos ────────────────────────────
  const [globalDocs, setGlobalDocs] = useState([]);
  const [docsLoading, setDocsLoading] = useState(false);
  const [docSearch, setDocSearch] = useState("");
  const [docFilter, setDocFilter] = useState("todos");

  // ─── Estado de Usuários / Estatísticas ─────────────────────────────────────
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);

  const refreshTemplates = useCallback((keepId = selectedModelId) => {
    const list = TemplateService.getAllTemplates({includeDrafts: true});
    setAllTemplates(list);
    const current = TemplateService.getTemplateById(keepId, {includeDrafts: true}) || list[0] || null;
    setEditingModel(current);
    if (current) {
      setSelectedModelId(current.id);
      if (!current.variants?.some((v) => v.id === activeVariantId)) {
        setActiveVariantId(current.defaultVariant || current.variants?.[0]?.id || "imovel");
      }
    }
  }, [activeVariantId, selectedModelId]);

  useEffect(() => {
    let cancelled = false; setModelBusy(true); setModelSyncError('');
    TemplateSyncService.getDraft(selectedModelId).then(draft => {
      if (!cancelled) { setDraftRevision(draft?.revision || 0); if(draft?.definition) setEditingModel(draft.definition); }
    }).catch(() => { if(!cancelled)setModelSyncError('Não foi possível carregar o rascunho compartilhado. As edições locais foram preservadas.'); }).finally(()=>{if(!cancelled)setModelBusy(false);});
    return()=>{cancelled=true;};
  },[selectedModelId]);
  const handleSelectModel = (id) => {
    const tpl = TemplateService.getTemplateById(id, {includeDrafts: true});
    if (!tpl) return;
    setSelectedModelId(id);
    setEditingModel(tpl);
    setActiveVariantId(tpl.defaultVariant || tpl.variants?.[0]?.id || "imovel");
    setSimulatePreview(false);
  };

  // Carrega todos os documentos (locais + banco) para acesso total do Admin
  const loadGlobalDocuments = useCallback(async () => {
    setDocsLoading(true);
    try {
      const mergedMap = new Map();

      for (const doc of userDocuments || []) {
        if (doc?.id) mergedMap.set(doc.id, doc);
      }

      const localStored = StorageService.loadDocuments(userId) || [];
      for (const doc of localStored) {
        if (doc?.id && !mergedMap.has(doc.id)) mergedMap.set(doc.id, doc);
      }

      try {
        const remoteDocs = await DocumentService.fetchAll(null);
        for (const doc of remoteDocs || []) {
          if (doc?.id) mergedMap.set(doc.id, doc);
        }
      } catch {
        // Ignora erro se tabela remota exigir filtro
      }

      setGlobalDocs(Array.from(mergedMap.values()));
    } finally {
      setDocsLoading(false);
    }
  }, [userDocuments, userId]);

  const loadOverviewData = useCallback(async () => {
    try {
      const [st, usr] = await Promise.all([
        AdminService.getStats().catch(() => null),
        AdminService.getUsers({ page: 1, pageSize: 50 }).catch(() => ({ users: [] })),
      ]);
      if (st) setStats(st);
      if (usr?.users) setUsers(usr.users);
    } catch {
      // Fallback silencioso
    }
  }, []);

  useEffect(() => {
    loadGlobalDocuments();
    loadOverviewData();
  }, [loadGlobalDocuments, loadOverviewData]);

  // ─── Helpers do Estúdio de Modelos ─────────────────────────────────────────
  const currentVariantBlocks = useMemo(() => {
    if (!editingModel || !activeVariantId) return [];
    return editingModel.documentBody?.[activeVariantId] || [];
  }, [editingModel, activeVariantId]);

  const allVariantSections = useMemo(() => {
    if (!editingModel) return [];
    const common = editingModel.commonSections || [];
    const variantSec = editingModel.variantSections?.[activeVariantId] || [];
    return [...common, ...variantSec];
  }, [editingModel, activeVariantId]);

  const availableVariables = useMemo(() => {
    const vars = [];
    const seen = new Set();
    for (const sec of allVariantSections) {
      for (const f of sec.fields || []) {
        if (!seen.has(f.key)) {
          seen.add(f.key);
          vars.push({ key: f.key, label: f.label || f.key, section: sec.title });
        }
      }
    }
    return vars;
  }, [allVariantSections]);

  const simulatedBlocks = useMemo(() => {
    if (!simulatePreview || !editingModel) return currentVariantBlocks;
    // Salva temporariamente na memória para interpolar com dados mock
    const mockData = generateMockFormData(editingModel.id, activeVariantId, allVariantSections);
    return getDocumentBody(editingModel.id, activeVariantId, mockData, {}, editingModel) || currentVariantBlocks;
  }, [simulatePreview, editingModel, activeVariantId, allVariantSections, currentVariantBlocks]);

  const handleUpdateVariantBlocks = (nextBlocks) => {
    setEditingModel((prev) => ({
      ...prev,
      documentBody: {
        ...(prev.documentBody || {}),
        [activeVariantId]: nextBlocks,
      },
    }));
  };

  const handleSaveModelChanges = async () => {
    if (!editingModel || modelBusy) return;
    setModelBusy(true); setModelSyncError('');
    try {
      const result = await TemplateSyncService.saveDraft(editingModel,draftRevision);
      setDraftRevision(result.revision); const saved = TemplateService.saveTemplate(result.definition); setEditingModel(saved);
      setAllTemplates(TemplateService.getAllTemplates({includeDrafts:true})); showToast.success('Rascunho salvo no servidor. Publique para disponibilizar aos clientes.');
    } catch(err) { TemplateService.saveTemplate(editingModel); setModelSyncError(err.message || 'Não foi possível sincronizar. Rascunho preservado neste navegador.'); }
    finally { setModelBusy(false); }
  };
  const handlePublishModel = async () => {
    if (!editingModel || modelBusy || !window.confirm('Publicar este modelo para novos documentos? Documentos existentes manterão o modelo preservado.')) return;
    setModelBusy(true); setModelSyncError('');
    try {
      const draft = await TemplateSyncService.saveDraft(editingModel,draftRevision); setDraftRevision(draft.revision);
      await TemplateSyncService.publish(editingModel.id,draft.revision); showToast.success('Modelo publicado para novos documentos.');
    } catch(err) { setModelSyncError(err.message || 'Não foi possível publicar.'); }
    finally { setModelBusy(false); }
  };

  const handleResetModel = () => {
    if (!editingModel) return;
    const restored = TemplateService.resetTemplate(editingModel.id);
    setEditingModel(restored);
    setAllTemplates(TemplateService.getAllTemplates({includeDrafts: true}));
    showToast.info(`Modelo "${restored.name}" restaurado para o padrão original.`);
  };

  const handleToggleModelActive = (tpl) => {
    const nextActive = !tpl.available;
    TemplateService.setTemplateActive(tpl.id, nextActive);
    refreshTemplates(selectedModelId);
    showToast.success(
      nextActive
        ? `Modelo "${tpl.name}" ativado no catálogo!`
        : `Modelo "${tpl.name}" ocultado do catálogo principal.`,
    );
  };

  const handleCreateNewModel = (e) => {
    e.preventDefault();
    if (!newModelForm.name.trim()) {
      showToast.error("Informe o nome do novo modelo.");
      return;
    }
    const created = TemplateService.createTemplate(newModelForm);
    setShowNewModelModal(false);
    setNewModelForm({ name: "", description: "", legislation: "Código Civil (Lei nº 10.406/2002)" });
    refreshTemplates(created.id);
    showToast.success(`Modelo "${created.name}" criado com sucesso!`);
  };

  const handleAddVariant = () => {
    const name = window.prompt("Nome da nova variação (ex: Imóvel Comercial, Embarcação):");
    if (!name || !name.trim()) return;
    const id = name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || `var-${Date.now()}`;

    const sourceBlocks = editingModel.documentBody?.[activeVariantId] || [];
    const sourceSections = editingModel.variantSections?.[activeVariantId] || [];

    setEditingModel((prev) => ({
      ...prev,
      variants: [
        ...(prev.variants || []),
        { id, name: name.trim(), description: `Variação ${name.trim()}`, icon: "📄" },
      ],
      variantSections: {
        ...(prev.variantSections || {}),
        [id]: JSON.parse(JSON.stringify(sourceSections)),
      },
      documentBody: {
        ...(prev.documentBody || {}),
        [id]: JSON.parse(JSON.stringify(sourceBlocks)),
      },
    }));
    setActiveVariantId(id);
    showToast.success(`Variação "${name.trim()}" adicionada! Clique em Salvar Modelo para gravar.`);
  };

  const handleAdminDuplicateDoc = (doc) => {
    const now = new Date();
    const dateLabel = now.toLocaleDateString("pt-BR", { day: "numeric", month: "short" });
    const copy = {
      ...JSON.parse(JSON.stringify(doc)),
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
      title: `${doc.title || doc.documentTypeName || "Documento"} (Cópia)`,
      date: dateLabel,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    const nextDocs = [copy, ...(userDocuments || [])];
    setUserDocuments(nextDocs);
    StorageService.saveDocuments(nextDocs, userId);
    setGlobalDocs((prev) => [copy, ...prev]);
    showToast.success("Documento duplicado com sucesso!");
  };

  const handlePreviewModelPDF = async () => {
    if (!editingModel) return;
    try {
      const saved = editingModel;
      const mockData = generateMockFormData(saved.id, activeVariantId, allVariantSections);
      await generatePDF({
        type: "GENERATE_LEGAL",
        formData: {...mockData, _templateSnapshot: saved},
        docType: saved,
        disabledFields: {},
        variantId: activeVariantId,
      });
      showToast.success("PDF de demonstração do modelo gerado!");
    } catch (err) {
      console.error("[AdminPage] Erro ao testar PDF do modelo:", err);
      showToast.error("Erro ao gerar PDF de teste.");
    }
  };

  const handleAddSectionToModel = (isVariantSection) => {
    const title = window.prompt(
      isVariantSection
        ? `Título da nova seção exclusiva para a variação "${activeVariantId}":`
        : "Título da nova seção comum a todas as variações:",
    );
    if (!title || !title.trim()) return;
    const id = title
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/(^_|_$)/g, "") || `sec_${Date.now()}`;

    const newSection = {
      id,
      title: title.trim(),
      icon: "📄",
      fields: [],
    };

    setEditingModel((prev) => {
      if (isVariantSection) {
        const list = [...(prev.variantSections?.[activeVariantId] || []), newSection];
        return {
          ...prev,
          variantSections: { ...(prev.variantSections || {}), [activeVariantId]: list },
        };
      }
      return {
        ...prev,
        commonSections: [...(prev.commonSections || []), newSection],
      };
    });
    showToast.success(`Seção "${title.trim()}" criada! Adicione campos nela.`);
  };

  const handleOpenModelInEditor = () => {
    const saved = TemplateService.saveTemplate(editingModel);
    setEditingDocId(null);
    setDocumentType(saved);
    setSelectedVariant(activeVariantId);
    setLegalFormData({});
    setDisabledFields({});
    setLegalStep(1);
    navigate("legalEditor");
  };

  // ─── Ações do Admin sobre Qualquer Documento ───────────────────────────────
  const handleAdminOpenDocument = (doc, openInCanvas = false) => {
    if (doc.type === "resume") {
      const data = doc.formData || doc.draft?.formData || INITIAL_FORM_DATA;
      setFormData(data);
      setSelectedTemplate(
        doc.template ||
          doc.draft?.selectedTemplate ||
          (doc.templateId ? { id: doc.templateId, name: doc.templateName || "Executivo" } : null),
      );
      setDocumentType(null);
      setEditingDocId(doc.status === "finalizado" ? doc.id : null);
      setCurrentStep(0);
      navigate(openInCanvas ? "preview" : "editor");
      return;
    }

    const docTypeId = doc.documentType || doc.draft?.documentType?.id || doc.draft?.documentType || "compra-venda";
    const fullDocType = TemplateService.getTemplateById(docTypeId, {includeDrafts: true}) || {
      id: docTypeId,
      name: doc.documentTypeName || doc.title || "Contrato",
    };
    const variant =
      doc.variantId ||
      doc.variant?.id ||
      doc.variant ||
      doc.draft?.selectedVariant ||
      fullDocType.defaultVariant ||
      "imovel";
    const data = doc.legalData || doc.draft?.legalFormData || doc.draft?.formData || {};
    const disabled = doc.draft?.disabledFields || {};

    setDocumentType(fullDocType);
    setSelectedVariant(variant);
    setLegalFormData(data);
    setDisabledFields(disabled);
    setEditingDocId(doc.status === "finalizado" ? doc.id : null);

    if (openInCanvas) {
      navigate("preview");
    } else {
      setLegalStep(1);
      navigate("legalEditor");
    }
  };

  const handleAdminDownloadPDF = async (doc) => {
    try {
      if (doc.type === "resume") {
        const data = doc.formData || doc.draft?.formData || INITIAL_FORM_DATA;
        const tpl = doc.template || (doc.templateId ? { id: doc.templateId, name: doc.templateName } : null);
        await generatePDF({ type: "GENERATE_RESUME", documentCode: doc.code, revision: doc.revision, formData: data, template: tpl });
      } else {
        const docTypeId = doc.documentType || doc.draft?.documentType?.id || "compra-venda";
        const fullDocType = TemplateService.getTemplateById(docTypeId, {includeDrafts: true}) || {
          id: docTypeId,
          name: doc.documentTypeName || doc.title || "Contrato",
        };
        const variant =
          doc.variantId || doc.variant?.id || doc.variant || doc.draft?.selectedVariant || fullDocType.defaultVariant;
        const data = doc.legalData || doc.draft?.legalFormData || doc.draft?.formData || {};
        await generatePDF({
          type: "GENERATE_LEGAL",
          documentCode: doc.code, revision: doc.revision,
          formData: data,
          docType: fullDocType,
          disabledFields: doc.draft?.disabledFields || {},
          variantId: variant,
        });
      }
      showToast.success("PDF gerado com sucesso!");
    } catch (err) {
      console.error("[AdminPage] Erro ao baixar PDF:", err);
      showToast.error("Erro ao gerar PDF.");
    }
  };

  const handleAdminDeleteDoc = async (doc) => {
    if (!window.confirm(`Excluir permanentemente o documento "${doc.title || "Sem título"}"?`)) return;
    const nextDocs = (userDocuments || []).filter((d) => d.id !== doc.id);
    setUserDocuments(nextDocs);
    StorageService.saveDocuments(nextDocs, userId);
    setGlobalDocs((prev) => prev.filter((d) => d.id !== doc.id));
    try {
      if (!String(doc.id).startsWith("draft-")) {
        await DocumentService.remove(doc.id);
      }
    } catch {
      // ignora erro se já removido
    }
    showToast.success("Documento excluído pelo Administrador.");
  };

  const filteredGlobalDocs = useMemo(() => {
    const q = docSearch.toLowerCase().trim();
    return globalDocs.filter((doc) => {
      if (docFilter === "legal" && doc.type === "resume") return false;
      if (docFilter === "resume" && doc.type !== "resume") return false;
      if (docFilter === "finalizado" && doc.status !== "finalizado") return false;
      if (docFilter === "rascunho" && doc.status !== "rascunho") return false;

      return matchesDocumentSearch(doc, q);
    });
  }, [globalDocs, docSearch, docFilter]);

  // ─── Edição de Campos no Estúdio ───────────────────────────────────────────
  const handleAddFieldToSection = (sectionId, isVariantSection) => {
    const label = window.prompt("Nome do novo campo (ex: Prazo de Entrega das Chaves):");
    if (!label || !label.trim()) return;
    const key = label
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/(^_|_$)/g, "");

    const newField = {
      key,
      label: label.trim(),
      type: "text",
      required: false,
      placeholder: `Informe ${label.trim().toLowerCase()}`,
      hint: "",
      disableable: true,
    };

    setEditingModel((prev) => {
      if (isVariantSection) {
        const list = (prev.variantSections?.[activeVariantId] || []).map((s) =>
          s.id === sectionId ? { ...s, fields: [...(s.fields || []), newField] } : s,
        );
        return {
          ...prev,
          variantSections: { ...(prev.variantSections || {}), [activeVariantId]: list },
        };
      }
      const list = (prev.commonSections || []).map((s) =>
        s.id === sectionId ? { ...s, fields: [...(s.fields || []), newField] } : s,
      );
      return { ...prev, commonSections: list };
    });
    showToast.info(`Campo {${key}} adicionado! Use {${key}} nas cláusulas do Canvas.`);
  };

  const handleUpdateFieldProp = (sectionId, isVariantSection, fieldKey, updates) => {
    setEditingModel((prev) => {
      const updateList = (sections) =>
        (sections || []).map((s) => {
          if (s.id !== sectionId) return s;
          return {
            ...s,
            fields: (s.fields || []).map((f) => (f.key === fieldKey ? { ...f, ...updates } : f)),
          };
        });

      if (isVariantSection) {
        return {
          ...prev,
          variantSections: {
            ...(prev.variantSections || {}),
            [activeVariantId]: updateList(prev.variantSections?.[activeVariantId]),
          },
        };
      }
      return { ...prev, commonSections: updateList(prev.commonSections) };
    });
  };

  const handleRemoveField = (sectionId, isVariantSection, fieldKey) => {
    setEditingModel((prev) => {
      const updateList = (sections) =>
        (sections || []).map((s) => {
          if (s.id !== sectionId) return s;
          return { ...s, fields: (s.fields || []).filter((f) => f.key !== fieldKey) };
        });

      if (isVariantSection) {
        return {
          ...prev,
          variantSections: {
            ...(prev.variantSections || {}),
            [activeVariantId]: updateList(prev.variantSections?.[activeVariantId]),
          },
        };
      }
      return { ...prev, commonSections: updateList(prev.commonSections) };
    });
  };

  const activeTemplatesList = allTemplates.filter((t) => t.available);
  const inactiveTemplatesList = allTemplates.filter((t) => !t.available);

  return (
    <AdminRoute>
      <div style={{ minHeight: "100vh", background: "var(--navy)", color: "var(--text)", fontFamily: "var(--font-body)" }}>
        <style>{`
          .admin-grid-2 {
            display: grid;
            grid-template-columns: 280px minmax(0, 1fr);
            gap: 20px;
            align-items: start;
          }
          .admin-doc-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 14px;
            padding: 16px;
            border-radius: 14px;
            background: var(--surface);
            border: 1px solid var(--border);
            transition: border-color 0.15s ease;
          }
          .admin-doc-row:hover {
            border-color: rgba(20, 184, 166, 0.35);
          }
          @media (max-width: 900px) {
            .admin-grid-2 {
              grid-template-columns: 1fr;
            }
          }
          @media (max-width: 640px) {
            .admin-doc-row {
              flex-direction: column;
              align-items: stretch;
            }
            .admin-doc-actions {
              width: 100%;
              display: grid !important;
              grid-template-columns: 1fr 1fr;
            }
            .admin-tabs {
              overflow: visible !important;
              flex-wrap: wrap;
              padding-bottom: 0 !important;
            }
            .admin-tabs button {
              flex: 1 1 calc(50% - 8px);
              justify-content: center;
              min-width: 0;
              min-height: 54px;
              padding: 10px 8px !important;
              white-space: normal !important;
              text-align: center;
            }
            .admin-status-badge {
              display: none !important;
            }
          }
        `}</style>

        <AppNavbar
          title="Painel Administrador · Kriou Docs"
          mobileTitle="Painel Admin"
          leftAction={
            <button
              onClick={() => navigate("dashboard")}
              aria-label="Voltar ao Dashboard"
              style={{
                background: "var(--surface-2)",
                border: "1px solid var(--border)",
                color: "var(--text)",
                cursor: "pointer",
                padding: "8px 12px",
                borderRadius: 10,
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                fontSize: 12.5,
                fontWeight: 700,
              }}
            >
              <Icon name="ChevronLeft" className="w-4 h-4" />
              <span>Dashboard</span>
            </button>
          }
          rightAction={
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span
                className="admin-status-badge"
                style={{
                  fontSize: 11,
                  fontWeight: 800,
                  padding: "5px 10px",
                  borderRadius: 999,
                  background: "rgba(20,184,166,0.12)",
                  color: "var(--teal)",
                  border: "1px solid rgba(20,184,166,0.28)",
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                Admin Total
              </span>
            </div>
          }
        />

        <div style={{ maxWidth: 1240, margin: "0 auto", padding: "20px 16px 80px" }}>
          {/* ── Navegação Principal do Admin ────────────────────────────────── */}
          <div
            className="admin-tabs"
            style={{
              display: "flex",
              gap: 8,
              overflowX: "auto",
              paddingBottom: 6,
              marginBottom: 22,
              borderBottom: "1px solid var(--border)",
            }}
          >
            {TABS.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "10px 18px",
                    borderRadius: 12,
                    border: active ? "1.5px solid var(--coral)" : "1.5px solid transparent",
                    background: active ? "var(--coral)" : "var(--surface)",
                    color: active ? "#fff" : "var(--text-dim)",
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                    transition: "all 0.15s ease",
                  }}
                >
                  <Icon name={t.icon} className="w-4 h-4" />
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* ══════════════════════════════════════════════════════════════════
              ABA 1: ESTÚDIO DE MODELOS & CANVAS
             ══════════════════════════════════════════════════════════════════ */}
          {modelSyncError && <p role="alert" style={{padding:16,color:"var(--coral)"}}>{modelSyncError}</p>}
          {activeTab === "clients" && <AdminClientHub />}

          {activeTab === "templates" && (
            <div className="admin-grid-2">
              {/* Coluna Esquerda: Seletor de Modelos */}
              <div
                style={{
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  borderRadius: 16,
                  padding: 16,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                  <span style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--teal)" }}>
                    Modelo Ativo ({activeTemplatesList.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowNewModelModal(true)}
                    style={{
                      padding: "5px 10px",
                      borderRadius: 8,
                      border: "1px solid rgba(20,184,166,0.3)",
                      background: "rgba(20,184,166,0.1)",
                      color: "var(--teal)",
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    + Novo Modelo
                  </button>
                </div>

                <div style={{ display: "grid", gap: 8 }}>
                  {activeTemplatesList.map((tpl) => {
                    const isSelected = tpl.id === selectedModelId;
                    return (
                      <div
                        key={tpl.id}
                        onClick={() => handleSelectModel(tpl.id)}
                        style={{
                          padding: "12px 14px",
                          borderRadius: 12,
                          cursor: "pointer",
                          border: isSelected ? "1.5px solid var(--teal)" : "1px solid var(--border)",
                          background: isSelected ? "rgba(20,184,166,0.10)" : "var(--surface-2)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 8,
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 13.5, fontWeight: 800, color: "var(--text)" }}>{tpl.name}</div>
                          <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>
                            {(tpl.variants || []).length} variações · {tpl._isCustomized ? "Editado" : "Padrão"}
                          </div>
                        </div>
                        <span
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: "50%",
                            background: "var(--teal)",
                            flexShrink: 0,
                          }}
                        />
                      </div>
                    );
                  })}
                </div>

                {/* Outros Modelos na Biblioteca (Ocultos no Protótipo Inicial) */}
                {inactiveTemplatesList.length > 0 && (
                  <div style={{ marginTop: 18, paddingTop: 14, borderTop: "1px solid var(--border)" }}>
                    <button
                      type="button"
                      onClick={() => setShowAllInactiveModels((prev) => !prev)}
                      style={{
                        width: "100%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        background: "none",
                        border: "none",
                        color: "var(--text-muted)",
                        fontSize: 11.5,
                        fontWeight: 700,
                        cursor: "pointer",
                        padding: "4px 0",
                      }}
                    >
                      <span>Biblioteca Futura ({inactiveTemplatesList.length} ocultos)</span>
                      <span>{showAllInactiveModels ? "▲" : "▼"}</span>
                    </button>

                    {showAllInactiveModels && (
                      <div style={{ display: "grid", gap: 6, marginTop: 10 }}>
                        {inactiveTemplatesList.map((tpl) => (
                          <div
                            key={tpl.id}
                            style={{
                              padding: "8px 10px",
                              borderRadius: 10,
                              background: "var(--surface-2)",
                              border: selectedModelId === tpl.id ? "1px solid var(--gold)" : "1px solid var(--border)",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: 8,
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => handleSelectModel(tpl.id)}
                              style={{
                                background: "none",
                                border: "none",
                                color: "var(--text-dim)",
                                fontSize: 12.5,
                                fontWeight: 600,
                                textAlign: "left",
                                cursor: "pointer",
                                padding: 0,
                              }}
                            >
                              {tpl.name}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleModelActive(tpl)}
                              style={{
                                padding: "3px 8px",
                                borderRadius: 6,
                                border: "1px solid var(--border)",
                                background: "var(--surface)",
                                color: "var(--teal)",
                                fontSize: 11,
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              Ativar
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Coluna Direita: Editor do Modelo Selecionado */}
              {editingModel && (
                <div>
                  {/* Cabeçalho do Modelo */}
                  <div
                    style={{
                      background: "var(--surface)",
                      border: "1px solid var(--border)",
                      borderRadius: 16,
                      padding: 20,
                      marginBottom: 16,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 14 }}>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                          <h2 style={{ fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 900, margin: 0 }}>
                            {editingModel.name}
                          </h2>
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              padding: "3px 10px",
                              borderRadius: 999,
                              background: editingModel.available ? "rgba(16,185,129,0.14)" : "rgba(255,255,255,0.08)",
                              color: editingModel.available ? "var(--success)" : "var(--text-muted)",
                            }}
                          >
                            {editingModel.available ? "Ativo no Catálogo" : "Oculto"}
                          </span>
                        </div>
                        <p style={{ fontSize: 13, color: "var(--text-dim)", margin: "6px 0 0 0" }}>
                          {editingModel.description}
                        </p>
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <Button variant="secondary" size="small" icon="Download" onClick={handlePreviewModelPDF}>
                          PDF Demo
                        </Button>
                        <Button variant="secondary" size="small" icon="Eye" onClick={handleOpenModelInEditor}>
                          Testar no Editor
                        </Button>
                        <Button variant="primary" size="small" icon="Check" disabled={modelBusy} onClick={handleSaveModelChanges}>
                          Salvar rascunho
                        </Button>
                        <Button variant="primary" size="small" disabled={modelBusy} onClick={handlePublishModel}>Publicar modelo</Button>
                      </div>
                    </div>

                    {/* Seletor de Variações do Modelo (Ex: Imóvel, Veículo, Terreno) */}
                    <div style={{ marginTop: 18, paddingTop: 14, borderTop: "1px solid var(--border)" }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", marginBottom: 8, textTransform: "uppercase" }}>
                        Variação do Contrato:
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        {(editingModel.variants || []).map((v) => {
                          const active = v.id === activeVariantId;
                          return (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() => setActiveVariantId(v.id)}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 8,
                                padding: "8px 14px",
                                borderRadius: 10,
                                border: active ? "1.5px solid var(--teal)" : "1px solid var(--border)",
                                background: active ? "rgba(20,184,166,0.12)" : "var(--surface-2)",
                                color: active ? "var(--teal)" : "var(--text)",
                                fontSize: 12.5,
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              <span>{v.icon || "📄"}</span>
                              <span>{v.name}</span>
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          onClick={handleAddVariant}
                          style={{
                            padding: "8px 12px",
                            borderRadius: 10,
                            border: "1px dashed var(--border)",
                            background: "transparent",
                            color: "var(--text-muted)",
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          + Nova Variação
                        </button>
                      </div>
                    </div>

                    {/* Sub-abas do Estúdio */}
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginTop: 16 }}>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {[
                          { id: "canvas", label: "1. Canvas de Cláusulas (A4)" },
                          { id: "fields", label: `2. Campos do Formulário (${availableVariables.length})` },
                          { id: "settings", label: "3. Configurações do Modelo" },
                        ].map((sub) => (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => setStudioSubTab(sub.id)}
                            style={{
                              padding: "7px 14px",
                              borderRadius: 9,
                              border: "none",
                              background: studioSubTab === sub.id ? "var(--coral)" : "var(--surface-2)",
                              color: studioSubTab === sub.id ? "#fff" : "var(--text-dim)",
                              fontSize: 12,
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            {sub.label}
                          </button>
                        ))}
                      </div>

                      {studioSubTab === "canvas" && (
                        <button
                          type="button"
                          onClick={() => setSimulatePreview((prev) => !prev)}
                          style={{
                            padding: "7px 12px",
                            borderRadius: 9,
                            border: simulatePreview ? "1px solid var(--gold)" : "1px solid var(--border)",
                            background: simulatePreview ? "rgba(212,175,55,0.14)" : "var(--surface-2)",
                            color: simulatePreview ? "var(--gold)" : "var(--text-dim)",
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          {simulatePreview ? "Modo Simulação Real (Ativo)" : "Simular com Dados Preenchidos"}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* SUB-ABA 1: CANVAS DO MODELO */}
                  {studioSubTab === "canvas" && (
                    <DocumentCanvas
                      mode="template"
                      blocks={simulatePreview ? simulatedBlocks : currentVariantBlocks}
                      onChangeBlocks={handleUpdateVariantBlocks}
                      legislation={editingModel.legislation}
                      onChangeLegislation={(val) => setEditingModel((prev) => ({ ...prev, legislation: val }))}
                      availableVariables={availableVariables}
                      readOnly={simulatePreview}
                    />
                  )}

                  {/* SUB-ABA 2: CAMPOS DO FORMULÁRIO */}
                  {studioSubTab === "fields" && (
                    <div style={{ display: "grid", gap: 14 }}>
                      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "flex-end" }}>
                        <Button
                          variant="secondary"
                          size="small"
                          icon="Plus"
                          onClick={() => handleAddSectionToModel(false)}
                        >
                          Nova Seção Comum
                        </Button>
                        <Button
                          variant="secondary"
                          size="small"
                          icon="Plus"
                          onClick={() => handleAddSectionToModel(true)}
                        >
                          Nova Seção p/ {activeVariantId}
                        </Button>
                      </div>
                      {[
                        ...(editingModel.commonSections || []).map((s) => ({ ...s, _isVariant: false })),
                        ...(editingModel.variantSections?.[activeVariantId] || []).map((s) => ({ ...s, _isVariant: true })),
                      ].map((section) => (
                        <div
                          key={`${section._isVariant ? "var" : "com"}-${section.id}`}
                          style={{
                            background: "var(--surface)",
                            border: "1px solid var(--border)",
                            borderRadius: 14,
                            padding: 18,
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
                            <div>
                              <span style={{ fontSize: 15, fontWeight: 800, color: "var(--text)" }}>{section.title}</span>
                              <span style={{ marginLeft: 8, fontSize: 11, color: "var(--text-muted)" }}>
                                ({section._isVariant ? `Específico: ${activeVariantId}` : "Comum a todas as variações"})
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleAddFieldToSection(section.id, section._isVariant)}
                              style={{
                                padding: "6px 12px",
                                borderRadius: 8,
                                border: "1px solid rgba(20,184,166,0.3)",
                                background: "rgba(20,184,166,0.1)",
                                color: "var(--teal)",
                                fontSize: 12,
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              + Adicionar Campo
                            </button>
                          </div>

                          <div style={{ display: "grid", gap: 8 }}>
                            {(section.fields || []).map((f) => (
                              <div
                                key={f.key}
                                style={{
                                  display: "grid",
                                  gridTemplateColumns: "minmax(140px, 1.2fr) minmax(110px, 0.8fr) auto auto",
                                  gap: 10,
                                  alignItems: "center",
                                  padding: "10px 12px",
                                  borderRadius: 10,
                                  background: "var(--surface-2)",
                                  border: "1px solid var(--border)",
                                }}
                              >
                                <div>
                                  <input
                                    type="text"
                                    value={f.label || ""}
                                    onChange={(e) =>
                                      handleUpdateFieldProp(section.id, section._isVariant, f.key, { label: e.target.value })
                                    }
                                    style={{
                                      width: "100%",
                                      background: "transparent",
                                      border: "none",
                                      color: "var(--text)",
                                      fontSize: 13,
                                      fontWeight: 700,
                                      outline: "none",
                                    }}
                                  />
                                  <div style={{ fontSize: 11, color: "var(--teal)", fontFamily: "monospace" }}>
                                    {`{${f.key}}`}
                                  </div>
                                </div>

                                <select
                                  value={f.type || "text"}
                                  onChange={(e) =>
                                    handleUpdateFieldProp(section.id, section._isVariant, f.key, { type: e.target.value })
                                  }
                                  style={{
                                    padding: "6px 8px",
                                    borderRadius: 8,
                                    border: "1px solid var(--border)",
                                    background: "var(--surface)",
                                    color: "var(--text)",
                                    fontSize: 12,
                                  }}
                                >
                                  {FIELD_TYPES.map((ft) => (
                                    <option key={ft.value} value={ft.value}>
                                      {ft.label}
                                    </option>
                                  ))}
                                </select>

                                <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--text-dim)", cursor: "pointer" }}>
                                  <input
                                    type="checkbox"
                                    checked={Boolean(f.required)}
                                    onChange={(e) =>
                                      handleUpdateFieldProp(section.id, section._isVariant, f.key, { required: e.target.checked })
                                    }
                                  />
                                  Obrigatório
                                </label>

                                <button
                                  type="button"
                                  onClick={() => handleRemoveField(section.id, section._isVariant, f.key)}
                                  title="Remover campo"
                                  style={{
                                    padding: "4px 8px",
                                    borderRadius: 6,
                                    border: "none",
                                    background: "rgba(244,63,94,0.12)",
                                    color: "var(--coral)",
                                    fontSize: 12,
                                    fontWeight: 700,
                                    cursor: "pointer",
                                  }}
                                >
                                  Remover
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* SUB-ABA 3: CONFIGURAÇÕES DO MODELO */}
                  {studioSubTab === "settings" && (
                    <div
                      style={{
                        background: "var(--surface)",
                        border: "1px solid var(--border)",
                        borderRadius: 16,
                        padding: 20,
                        display: "grid",
                        gap: 16,
                      }}
                    >
                      <label style={{ display: "grid", gap: 6, fontSize: 12.5, fontWeight: 700, color: "var(--text-dim)" }}>
                        Nome do Modelo
                        <input
                          type="text"
                          value={editingModel.name || ""}
                          onChange={(e) => setEditingModel((prev) => ({ ...prev, name: e.target.value }))}
                          style={{
                            padding: "10px 14px",
                            borderRadius: 10,
                            border: "1px solid var(--border)",
                            background: "var(--surface-2)",
                            color: "var(--text)",
                            fontSize: 14,
                          }}
                        />
                      </label>

                      <label style={{ display: "grid", gap: 6, fontSize: 12.5, fontWeight: 700, color: "var(--text-dim)" }}>
                        Descrição Curta
                        <input
                          type="text"
                          value={editingModel.description || ""}
                          onChange={(e) => setEditingModel((prev) => ({ ...prev, description: e.target.value }))}
                          style={{
                            padding: "10px 14px",
                            borderRadius: 10,
                            border: "1px solid var(--border)",
                            background: "var(--surface-2)",
                            color: "var(--text)",
                            fontSize: 14,
                          }}
                        />
                      </label>

                      <label style={{ display: "grid", gap: 6, fontSize: 12.5, fontWeight: 700, color: "var(--text-dim)" }}>
                        Base Legal (exibida no cabeçalho e rodapé do PDF)
                        <input
                          type="text"
                          value={editingModel.legislation || ""}
                          onChange={(e) => setEditingModel((prev) => ({ ...prev, legislation: e.target.value }))}
                          style={{
                            padding: "10px 14px",
                            borderRadius: 10,
                            border: "1px solid var(--border)",
                            background: "var(--surface-2)",
                            color: "var(--text)",
                            fontSize: 14,
                          }}
                        />
                      </label>

                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12, paddingTop: 12, borderTop: "1px solid var(--border)" }}>
                        <Button
                          variant="secondary"
                          size="small"
                          onClick={() => handleToggleModelActive(editingModel)}
                        >
                          {editingModel.available ? "Ocultar Modelo do Catálogo" : "Ativar Modelo no Catálogo"}
                        </Button>

                        {!editingModel._isCustomModel && (
                          <button
                            type="button"
                            onClick={handleResetModel}
                            style={{
                              padding: "8px 14px",
                              borderRadius: 10,
                              border: "1px solid rgba(244,63,94,0.3)",
                              background: "rgba(244,63,94,0.08)",
                              color: "var(--coral)",
                              fontSize: 12.5,
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            Restaurar Padrão de Fábrica
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════
              ABA 2: TODOS OS DOCUMENTOS (ACESSO TOTAL / GOD MODE)
             ══════════════════════════════════════════════════════════════════ */}
          {activeTab === "documents" && (
            <div>
              <div
                style={{
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  borderRadius: 16,
                  padding: 18,
                  marginBottom: 18,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 12,
                }}
              >
                <div style={{ flex: 1, minWidth: 240 }}>
                  <input
                    type="search"
                    value={docSearch}
                    onChange={(e) => setDocSearch(e.target.value)}
                    placeholder="Buscar qualquer documento por título, nome da parte, CPF ou código..."
                    style={{
                      width: "100%",
                      padding: "11px 14px",
                      borderRadius: 10,
                      border: "1px solid var(--border)",
                      background: "var(--surface-2)",
                      color: "var(--text)",
                      fontSize: 13.5,
                    }}
                  />
                </div>

                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {[
                    { id: "todos", label: "Todos" },
                    { id: "legal", label: "Contratos" },
                    { id: "resume", label: "Currículos" },
                    { id: "finalizado", label: "Finalizados" },
                    { id: "rascunho", label: "Rascunhos" },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setDocFilter(f.id)}
                      style={{
                        padding: "8px 12px",
                        borderRadius: 9,
                        border: "none",
                        background: docFilter === f.id ? "var(--teal)" : "var(--surface-2)",
                        color: docFilter === f.id ? "#09141a" : "var(--text-dim)",
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {docsLoading ? (
                <div style={{ padding: 32, textAlign: "center", color: "var(--text-muted)" }}>
                  Carregando documentos...
                </div>
              ) : filteredGlobalDocs.length === 0 ? (
                <div
                  style={{
                    background: "var(--surface)",
                    border: "1px solid var(--border)",
                    borderRadius: 16,
                    padding: 40,
                    textAlign: "center",
                  }}
                >
                  <p style={{ fontSize: 15, fontWeight: 700, color: "var(--text)", marginBottom: 6 }}>
                    Nenhum documento encontrado
                  </p>
                  <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 18 }}>
                    Crie um contrato de Compra e Venda ou Currículo para editá-lo no Canvas ou gerenciar por aqui.
                  </p>
                  <Button variant="primary" size="small" icon="Plus" onClick={handleOpenModelInEditor}>
                    Criar Contrato de Compra e Venda
                  </Button>
                </div>
              ) : (
                <div style={{ display: "grid", gap: 10 }}>
                  {filteredGlobalDocs.map((doc) => (
                    <div key={doc.id} className="admin-doc-row">
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                          <span style={{ fontSize: 15, fontWeight: 800, color: "var(--text)" }}>
                            {doc.title || doc.documentTypeName || "Documento"}
                          </span>
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              padding: "2px 9px",
                              borderRadius: 999,
                              background:
                                doc.status === "finalizado"
                                  ? "rgba(16,185,129,0.14)"
                                  : "rgba(212,175,55,0.14)",
                              color: doc.status === "finalizado" ? "var(--success)" : "var(--gold)",
                            }}
                          >
                            {doc.status === "finalizado" ? "Finalizado" : "Rascunho"}
                          </span>
                          {doc.code && (
                            <span style={{ fontSize: 11, fontFamily: "monospace", color: "var(--text-muted)" }}>
                              #{doc.code}
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>
                          Tipo: {doc.type === "resume" ? "Currículo" : doc.documentTypeName || "Contrato Jurídico"} · Data:{" "}
                          {doc.date || (doc.createdAt ? new Date(doc.createdAt).toLocaleDateString("pt-BR") : "Hoje")}
                        </div>
                      </div>

                      <div className="admin-doc-actions" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <button
                          type="button"
                          onClick={() => handleAdminOpenDocument(doc, true)}
                          style={{
                            padding: "8px 13px",
                            borderRadius: 9,
                            border: "1px solid rgba(20,184,166,0.35)",
                            background: "rgba(20,184,166,0.12)",
                            color: "var(--teal)",
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          Abrir no Canvas
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdminOpenDocument(doc, false)}
                          style={{
                            padding: "8px 13px",
                            borderRadius: 9,
                            border: "1px solid var(--border)",
                            background: "var(--surface-2)",
                            color: "var(--text)",
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          Editar Campos
                        </button>
                        <button
                          type="button"
                          disabled={isGenerating}
                          onClick={() => handleAdminDownloadPDF(doc)}
                          style={{
                            padding: "8px 13px",
                            borderRadius: 9,
                            border: "none",
                            background: "var(--coral)",
                            color: "#fff",
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          Baixar PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdminDuplicateDoc(doc)}
                          style={{
                            padding: "8px 13px",
                            borderRadius: 9,
                            border: "1px solid var(--border)",
                            background: "var(--surface-2)",
                            color: "var(--text)",
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          Duplicar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdminDeleteDoc(doc)}
                          style={{
                            padding: "8px 11px",
                            borderRadius: 9,
                            border: "1px solid rgba(244,63,94,0.3)",
                            background: "rgba(244,63,94,0.08)",
                            color: "var(--coral)",
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          Excluir
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════
              ABA 3: VISÃO GERAL & USUÁRIOS
             ══════════════════════════════════════════════════════════════════ */}
          {activeTab === "overview" && (
            <div style={{ display: "grid", gap: 18 }}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                  gap: 14,
                }}
              >
                {[
                  { label: "Modelos Ativos", value: activeTemplatesList.length, color: "var(--teal)" },
                  { label: "Modelos na Biblioteca", value: allTemplates.length, color: "var(--gold)" },
                  { label: "Documentos no Sistema", value: Math.max(globalDocs.length, stats?.totalDocuments || 0), color: "var(--coral)" },
                  { label: "Usuários Registrados", value: Math.max(users.length, stats?.totalUsers || 1), color: "var(--text)" },
                ].map((card) => (
                  <div
                    key={card.label}
                    style={{
                      background: "var(--surface)",
                      border: "1px solid var(--border)",
                      borderRadius: 16,
                      padding: 20,
                    }}
                  >
                    <div style={{ fontFamily: "var(--font-display)", fontSize: 32, fontWeight: 900, color: card.color }}>
                      {card.value}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>{card.label}</div>
                  </div>
                ))}
              </div>

              <div
                style={{
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  borderRadius: 16,
                  padding: 20,
                }}
              >
                <h3 style={{ fontSize: 15, fontWeight: 800, margin: "0 0 14px 0" }}>Usuários do Sistema</h3>
                <div style={{ display: "grid", gap: 8 }}>
                  {(users.length > 0
                    ? users
                    : [{ id: userId || "local", nome: "Reyvison", sobrenome: "Braz", email: "dev@krioudocs.local", role: "admin" }]
                  ).map((u) => (
                    <div
                      key={u.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        gap: 10,
                        padding: "12px 14px",
                        borderRadius: 12,
                        background: "var(--surface-2)",
                        border: "1px solid var(--border)",
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 13.5, fontWeight: 700 }}>
                          {[u.nome, u.sobrenome].filter(Boolean).join(" ") || u.email || "Usuário"}
                        </div>
                        <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{u.email || "Sem e-mail"}</div>
                      </div>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          padding: "3px 10px",
                          borderRadius: 999,
                          background: u.role === "admin" ? "rgba(244,63,94,0.14)" : "var(--surface)",
                          color: u.role === "admin" ? "var(--coral)" : "var(--text-dim)",
                        }}
                      >
                        {u.role || "user"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal para Criar Novo Modelo de Contrato */}
        {showNewModelModal && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(6, 8, 18, 0.76)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 16,
              zIndex: 100,
            }}
          >
            <form
              onSubmit={handleCreateNewModel}
              style={{
                width: "100%",
                maxWidth: 460,
                background: "var(--surface)",
                border: "1px solid var(--border)",
                borderRadius: 18,
                padding: 24,
                display: "grid",
                gap: 14,
              }}
            >
              <h3 style={{ fontFamily: "var(--font-display)", fontSize: 20, fontWeight: 800, margin: 0 }}>
                Novo Modelo de Contrato
              </h3>
              <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: 0 }}>
                O modelo já nasce pronto com estrutura de partes, cláusulas e assinaturas para você customizar no Canvas.
              </p>

              <label style={{ display: "grid", gap: 6, fontSize: 12, fontWeight: 700 }}>
                Nome do Modelo *
                <input
                  type="text"
                  required
                  placeholder="Ex: Contrato de Locação Comercial"
                  value={newModelForm.name}
                  onChange={(e) => setNewModelForm((prev) => ({ ...prev, name: e.target.value }))}
                  style={{
                    padding: "10px 12px",
                    borderRadius: 10,
                    border: "1px solid var(--border)",
                    background: "var(--surface-2)",
                    color: "var(--text)",
                    fontSize: 13.5,
                  }}
                />
              </label>

              <label style={{ display: "grid", gap: 6, fontSize: 12, fontWeight: 700 }}>
                Descrição
                <input
                  type="text"
                  placeholder="Breve descrição de quando usar este modelo"
                  value={newModelForm.description}
                  onChange={(e) => setNewModelForm((prev) => ({ ...prev, description: e.target.value }))}
                  style={{
                    padding: "10px 12px",
                    borderRadius: 10,
                    border: "1px solid var(--border)",
                    background: "var(--surface-2)",
                    color: "var(--text)",
                    fontSize: 13.5,
                  }}
                />
              </label>

              <label style={{ display: "grid", gap: 6, fontSize: 12, fontWeight: 700 }}>
                Base Legal
                <input
                  type="text"
                  value={newModelForm.legislation}
                  onChange={(e) => setNewModelForm((prev) => ({ ...prev, legislation: e.target.value }))}
                  style={{
                    padding: "10px 12px",
                    borderRadius: 10,
                    border: "1px solid var(--border)",
                    background: "var(--surface-2)",
                    color: "var(--text)",
                    fontSize: 13.5,
                  }}
                />
              </label>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 6 }}>
                <Button type="button" variant="secondary" size="small" onClick={() => setShowNewModelModal(false)}>
                  Cancelar
                </Button>
                <Button type="submit" variant="primary" size="small">
                  Criar e Abrir no Canvas
                </Button>
              </div>
            </form>
          </div>
        )}
      </div>
    </AdminRoute>
  );
};

export default AdminPage;
