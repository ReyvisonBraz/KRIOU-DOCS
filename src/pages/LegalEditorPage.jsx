import React, { useState, useCallback, useRef, useEffect, useMemo } from "react";
import { useApp } from "../context/AppContext";
import { useUnsavedChanges } from "../hooks/useUnsavedChanges";
import { useConfirm } from "../hooks/useConfirm";
import { prepareDocumentEdit } from "../domain/documents/prepareEdit";
import { Icon } from "../components/Icons";
import { DocumentCanvas } from "../components/DocumentCanvas";
import { generateDocumentCode } from "../utils/documentCode";
import { getDocumentById } from "../data/legalDocuments";
import {
  Card,
  Button,
  Badge,
  VariantSelector,
  SectionHeader,
  LegalFieldRenderer,
  ClientNoteBanner,
  AppNavbar,
  BottomNavigation,
  SaveIndicator,
  ConfirmDialog,
  RequirementsModal,
} from "../components/UI";
import showToast from "../utils/toast";
import StorageService from "../utils/storage";
import { ThemeToggle } from "../components/ThemeToggle";
import { generateMockFormData } from "../utils/mockData";
import DocumentReviewPanel from "../components/DocumentReviewPanel";
import { reviewDocument } from "../domain/documents/review";
import { moneyToWordsPtBr, MONEY_TO_EXTENSO_KEYS } from "../domain/documents/numberToWordsPtBr";
import { extractFromWhatsAppText } from "../domain/documents/whatsappExtractor";
import { lookupCep, lookupCnpj } from "../services/BrazilLookupService";
import { isFieldVisible } from "../domain/documents/fieldVisibility";
import { recognizeDocumentImage } from "../services/LocalOcrService";
import { ClientRecordService } from "../services/ClientRecordService";
import {
  getSectionsForVariant,
  validateFields,
  getDocumentBody,
} from "../data/legalDocuments";

const PARTY_KEYWORDS = [
  "vendedor", "comprador", "locador", "locatario", "outorgante", "outorgado",
  "doador", "donatario", "recebedor", "pagador", "companheiro",
  "autorizante", "menor", "acompanhante", "comodante", "comodatario", "permutante",
];

const SECTION_COLORS = [
  { bg: "color-mix(in srgb, var(--coral) 6%, transparent)", border: "var(--border)", accent: "var(--coral)", iconBg: "color-mix(in srgb, var(--coral) 9%, transparent)" },
  { bg: "color-mix(in srgb, var(--teal) 6%, transparent)", border: "var(--border)", accent: "var(--teal)", iconBg: "color-mix(in srgb, var(--teal) 9%, transparent)" },
  { bg: "color-mix(in srgb, var(--gold) 6%, transparent)", border: "var(--border)", accent: "var(--gold)", iconBg: "color-mix(in srgb, var(--gold) 9%, transparent)" },
  { bg: "var(--surface-2)", border: "var(--border)", accent: "var(--text-dim)", iconBg: "var(--surface-3)" },
  { bg: "color-mix(in srgb, var(--coral) 6%, transparent)", border: "var(--border)", accent: "var(--coral)", iconBg: "color-mix(in srgb, var(--coral) 9%, transparent)" },
  { bg: "color-mix(in srgb, var(--teal) 6%, transparent)", border: "var(--border)", accent: "var(--teal)", iconBg: "color-mix(in srgb, var(--teal) 9%, transparent)" },
  { bg: "color-mix(in srgb, var(--gold) 6%, transparent)", border: "var(--border)", accent: "var(--gold)", iconBg: "color-mix(in srgb, var(--gold) 9%, transparent)" },
  { bg: "var(--surface-2)", border: "var(--border)", accent: "var(--text-dim)", iconBg: "var(--surface-3)" },
];

const isPartySection = (id) => PARTY_KEYWORDS.some((kw) => id.includes(kw));
const SECTION_ICON_NAMES = {
  user: "User",
  money: "CreditCard",
  calendar: "Clock",
  building: "Home",
  car: "Tag",
  location: "MapPin",
};

const CepQuickFill = ({ enderecoKey, cidadeKey, onFill }) => {
  const [cep, setCep] = useState("");
  const [busy, setBusy] = useState(false);

  const handleCepChange = (raw) => {
    const digits = String(raw || "").replace(/\D/g, "").slice(0, 8);
    const formatted = digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
    setCep(formatted);
    if (digits.length === 8) {
      setBusy(true);
      lookupCep(digits)
        .then((found) => {
          if (found) onFill(found, enderecoKey, cidadeKey);
          else showToast.info("CEP não encontrado nas bases ViaCEP / BrasilAPI.");
        })
        .finally(() => setBusy(false));
    }
  };

  return (
    <div style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
      flexWrap: "wrap",
      padding: "10px 12px",
      marginBottom: 12,
      borderRadius: 10,
      background: "var(--surface)",
      border: "1px dashed var(--border)",
    }}>
      <span style={{ fontSize: 12, fontWeight: 600, color: "var(--text-dim)" }}>
        Autopreencher endereço pelo CEP (ViaCEP / BrasilAPI)
      </span>
      <input
        type="text"
        inputMode="numeric"
        value={cep}
        onChange={(e) => handleCepChange(e.target.value)}
        placeholder={busy ? "Buscando..." : "00000-000"}
        aria-label="Buscar endereço por CEP"
        style={{
          width: 132,
          padding: "6px 10px",
          borderRadius: 8,
          border: "1px solid var(--border)",
          background: "var(--surface-2)",
          color: "var(--text)",
          fontSize: 13,
          fontWeight: 600,
        }}
      />
    </div>
  );
};

const OptionalFieldsDisclosure = ({ initiallyOpen, stepColor, count, children }) => {
  const [isOpen, setIsOpen] = useState(initiallyOpen);
  return (
    <details
      className="le-optional-fields"
      open={isOpen}
      onToggle={(event) => setIsOpen(event.currentTarget.open)}
      style={{ marginTop: 16, padding: "0 14px", border: "1px solid var(--border)", borderRadius: 12, background: "var(--surface-2)" }}
    >
      <summary style={{ minHeight: 48, display: "flex", alignItems: "center", gap: 8, cursor: "pointer", color: stepColor.accent, fontSize: 13, fontWeight: 700, fontFamily: "var(--font-body)" }}>
        Dados adicionais opcionais
        <span style={{ color: "var(--text-muted)", fontSize: 12, fontWeight: 500 }}>({count})</span>
      </summary>
      <p style={{ margin: "0 0 12px", color: "var(--text-muted)", fontSize: 12, lineHeight: 1.5 }}>
        Esses dados podem complementar o documento. Você pode continuar sem preenchê-los.
      </p>
      {children}
    </details>
  );
};

const PERSON_RECORD_KEYS = [
  "nome",
  "cpf",
  "rg",
  "nacionalidade",
  "estado_civil",
  "profissao",
  "cep",
  "endereco",
  "cidade",
];

const getInstanceFieldPrefix = (instanceFields, sectionPrefix, instIdx) => {
  if (instanceFields.some((f) => f.key === `${sectionPrefix}_${instIdx}_nome`)) {
    return `${sectionPrefix}_${instIdx}`;
  }
  const bySuffix = instanceFields.find((f) => /_nome$/.test(f.key))?.key?.replace(/_nome$/, "");
  if (bySuffix) return bySuffix;
  if (instanceFields.some((f) => f.key === "nome_recebedor")) return "__recebedor";
  if (instanceFields.some((f) => f.key === "nome_pagador")) return "__pagador";
  return `${sectionPrefix}_${instIdx}`;
};

const getPartyInstances = (fields, prefix) => {
  const instances = [];
  for (let i = 0; i < 3; i++) {
    const hasInstance = fields.some((f) => f.key.startsWith(`${prefix}_${i}_`));
    if (hasInstance) {
      instances.push({
        index: i,
        fields: fields.filter((f) => f.key.startsWith(`${prefix}_${i}_`)),
      });
    }
  }
  if (instances.length === 0) {
    instances.push({ index: 0, fields });
  }
  return instances;
};

const getPartyIdentityFields = (instance) => instance.fields.filter((field) => (
  field.key.endsWith("_nome")
  || field.key.endsWith("_cpf")
  || field.key.endsWith("_rg")
  || field.key.endsWith("_estado_civil")
));

const TERRAIN_MEASURE_KEYS = ["medida_frente", "medida_fundo", "medida_direita", "medida_esquerda"];

const parseMetricValue = (value) => {
  const normalized = String(value || "").replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", ".");
  const number = Number.parseFloat(normalized);
  return Number.isFinite(number) && number > 0 ? number : null;
};

const calculateTerrainArea = (data) => {
  const [front, back, right, left] = TERRAIN_MEASURE_KEYS.map((key) => parseMetricValue(data[key]));
  if ([front, back, right, left].some((value) => value == null)) return "";
  const area = ((front + back) / 2) * ((right + left) / 2);
  return area.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const LegalEditorPage = () => {
  const {
    navigate,
    legalStep: currentStep,
    setLegalStep: setCurrentStep,
    legalFormData,
    setLegalFormData,
    documentType,
    setDocumentType,
    selectedVariant,
    setSelectedVariant,
    disabledFields,
    setDisabledFields,
    saveStatus,
    lastSaved,
    triggerLegalSave,
    userDocuments,
    setUserDocuments,
    userId,
    profile,
    saveDocument,
    updateDocument,
    editingDocId,
    setEditingDocId,
  } = useApp();


  const resolveFullDoc = useCallback(
    (docRef) => {
      if (!docRef) return getDocumentById("compra-venda");
      return legalFormData._templateSnapshot || getDocumentById(docRef.id || docRef) || docRef;
    },
    [legalFormData._templateSnapshot],
  );

  const [selectedDoc, setSelectedDoc] = useState(() => resolveFullDoc(documentType));
  const [stepErrors, setStepErrors] = useState({});
  const [showErrors, setShowErrors] = useState(false);
  const [showRequirements, setShowRequirements] = useState(false);
  const [showStepList, setShowStepList] = useState(false);
  const [expandedParties, setExpandedParties] = useState({});
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [splitPreview, setSplitPreview] = useState(false);
  const [showAIAssistant, setShowAIAssistant] = useState(false);
  const [aiPromptInput, setAiPromptInput] = useState("");
  const [isAiProcessing, setIsAiProcessing] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState([]);
  const [savedContacts, setSavedContacts] = useState([]);
  const [activeFieldKey, setActiveFieldKey] = useState(null);
  const [ocrProgress, setOcrProgress] = useState(null);
  const [isMobileViewport, setIsMobileViewport] = useState(() => (
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(max-width: 899px)").matches
      : false
  ));
  const manualExtensoKeysRef = useRef(new Set());
  const lastCepLookedUpRef = useRef({});

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(max-width: 899px)");
    const onChange = (e) => setIsMobileViewport(e.matches);
    setIsMobileViewport(mq.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    ClientRecordService.list(userId, "person")
      .then((list) => { if (!cancelled && Array.isArray(list)) setSavedContacts(list); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [userId]);

  const currentSections = useMemo(
    () => (selectedDoc && selectedVariant ? getSectionsForVariant(selectedDoc.id, selectedVariant) : []),
    [selectedDoc, selectedVariant],
  );
  const allVariantFields = useMemo(
    () => currentSections.flatMap((section) => section.fields || []),
    [currentSections],
  );
  const fieldMetaMap = useMemo(
    () => Object.fromEntries(allVariantFields.map((f) => [f.key, f])),
    [allVariantFields],
  );

  const handleCnpjLookup = useCallback(async (fieldKey, rawCnpj) => {
    const found = await lookupCnpj(rawCnpj);
    if (!found) {
      showToast.info("CNPJ não encontrado na BrasilAPI.");
      return;
    }
    const prevSnapshot = { ...legalFormData };
    const updates = { [fieldKey]: found.cnpj };
    const prefix = fieldKey.endsWith("_cpf_cnpj")
      ? fieldKey.slice(0, -9)
      : fieldKey.endsWith("_cnpj")
      ? fieldKey.slice(0, -5)
      : fieldKey.endsWith("_cpf")
      ? fieldKey.slice(0, -4)
      : null;

    if (fieldKey === "cpf_recebedor") updates.nome_recebedor = found.razaoSocial;
    else if (fieldKey === "cpf_pagador") updates.nome_pagador = found.razaoSocial;
    else if (prefix) {
      if (fieldMetaMap[`${prefix}_nome`]) updates[`${prefix}_nome`] = found.razaoSocial;
      if (fieldMetaMap[`${prefix}_endereco`] && found.enderecoBase) updates[`${prefix}_endereco`] = found.enderecoBase;
      if (fieldMetaMap[`${prefix}_cidade`] && found.cidadeUf) updates[`${prefix}_cidade`] = found.cidadeUf;
    }

    setLegalFormData((prev) => ({ ...prev, ...updates }));
    const undoOpts = {
      action: {
        label: "Desfazer",
        onClick: () => setLegalFormData(prevSnapshot),
      },
    };
    if (!found.ativa) {
      showToast.info(`CNPJ: ${found.razaoSocial} — atenção à situação cadastral (${found.situacaoCadastral}).`, undoOpts);
    } else {
      showToast.success(`CNPJ preenchido: ${found.razaoSocial}`, undoOpts);
    }
  }, [fieldMetaMap, legalFormData, setLegalFormData]);

  const handleOcrFileChange = useCallback(async (event) => {
    const file = event?.target?.files?.[0];
    if (!file) return;
    event.target.value = "";
    setOcrProgress(0);
    try {
      const { text } = await recognizeDocumentImage(file, {
        lang: "por",
        onProgress: (pct) => setOcrProgress(pct),
      });
      if (!text) {
        showToast.info("Não foi possível ler texto nítido nessa imagem.");
        return;
      }
      const nextText = aiPromptInput ? `${aiPromptInput}\n${text}` : text;
      setAiPromptInput(nextText);
      const { suggestions } = extractFromWhatsAppText(nextText, allVariantFields);
      if (suggestions.length > 0) {
        setAiSuggestions(suggestions.map((item) => ({ ...item, selected: true })));
        showToast.success(`Texto lido localmente (${suggestions.length} campo(s) sugerido(s)).`);
      } else {
        showToast.info("Texto extraído localmente da imagem. Confira ou edite acima antes de aplicar.");
      }
    } catch {
      showToast.error("Falha ao processar a imagem localmente.");
    } finally {
      setOcrProgress(null);
    }
  }, [aiPromptInput, allVariantFields]);

  // Extração determinística schema-aware com revisão item a item (zero dados fictícios)
  const handleAiSmartFill = () => {
    if (!aiPromptInput.trim()) {
      showToast.error("Cole uma mensagem do WhatsApp ou resumo do contrato para extrair os dados.");
      return;
    }

    setIsAiProcessing(true);
    try {
      const { suggestions } = extractFromWhatsAppText(aiPromptInput, allVariantFields);
      if (suggestions.length === 0) {
        setAiSuggestions([]);
        showToast.info("Não encontramos campos claros nesse texto. Tente incluir nomes, CPFs ou valor.");
        return;
      }
      setAiSuggestions(suggestions.map((item) => ({ ...item, selected: true })));
    } finally {
      setIsAiProcessing(false);
    }
  };

  const handleApplyAiSuggestions = () => {
    const selected = aiSuggestions.filter((item) => item.selected);
    if (selected.length === 0) {
      showToast.info("Selecione ao menos um campo para aplicar.");
      return;
    }
    const previousSnapshot = { ...legalFormData };
    const updates = {};
    const expandedKeys = {};

    for (const item of selected) {
      updates[item.key] = item.value;
      const multiMatch = item.key.match(/^(.+?)_([12])_/);
      if (multiMatch) {
        expandedKeys[`${multiMatch[1]}_${multiMatch[2]}`] = true;
      }
    }

    setLegalFormData((prev) => ({ ...prev, ...updates }));
    if (Object.keys(expandedKeys).length > 0) {
      setExpandedParties((prev) => ({ ...prev, ...expandedKeys }));
    }
    setAiSuggestions([]);
    setAiPromptInput("");
    setShowAIAssistant(false);
    showToast.success(`${selected.length} campo(s) preenchido(s) a partir do texto.`, {
      action: {
        label: "Desfazer",
        onClick: () => setLegalFormData(previousSnapshot),
      },
    });
  };

  const bottomNavRef = useRef(null);
  const contentRef = useRef(null);

  useEffect(() => {
    const full = resolveFullDoc(documentType);
    if (!documentType && full) {
      setDocumentType?.(full);
    }
    if (full && full.id !== selectedDoc?.id) {
      setSelectedDoc(full);
    }
  }, [documentType, setDocumentType, resolveFullDoc, selectedDoc?.id]);

  useEffect(() => {
    if (currentStep > 0 && !selectedVariant) {
      setCurrentStep(0);
    }
  }, [currentStep, selectedVariant, setCurrentStep]);

  useEffect(() => {
    const refreshFromAdmin = () => {
      if (selectedDoc?.id && !legalFormData._templateSnapshot) {
        const updated = getDocumentById(selectedDoc.id);
        if (updated) setSelectedDoc(updated);
      }
    };
    window.addEventListener("kriou:templates-updated", refreshFromAdmin);
    return () => window.removeEventListener("kriou:templates-updated", refreshFromAdmin);
  }, [selectedDoc?.id, legalFormData._templateSnapshot]);

  const scrollToTop = useCallback(() => {
    if (contentRef.current && typeof contentRef.current.scrollIntoView === "function") {
      contentRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    if (typeof window !== "undefined" && typeof window.scrollTo === "function") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  useEffect(() => { scrollToTop(); }, [currentStep, scrollToTop]);

  const { confirmState, requestConfirm, handleConfirm, handleCancel } = useConfirm();
  const isDirty = saveStatus === "saving" || saveStatus === "idle";
  useUnsavedChanges(isDirty);

  const steps = [];
  steps.push({ key: "variant", label: "Variação", icon: "GitBranch", color: SECTION_COLORS[0] });
  currentSections.forEach((section, i) => {
    const c = SECTION_COLORS[(i + 1) % SECTION_COLORS.length];
    steps.push({
      key: section.id, label: section.title, icon: section.icon || "FileText",
      color: c, isParty: isPartySection(section.id), sectionIndex: i,
    });
  });
  steps.push({ key: "review", label: "Revisão", icon: "Check", color: SECTION_COLORS[1] });
  steps.push({ key: "preview", label: "Visualizar", icon: "Eye", color: SECTION_COLORS[0] });

  const variantIndex = 0;
  const reviewIndex = steps.length - 2;
  const previewIndex = steps.length - 1;
  const isFirstStep = currentStep === 0;
  const isLastStep = currentStep === previewIndex;
  const isVariantStep = currentStep === variantIndex;
  const isReviewStep = currentStep === reviewIndex;
  const isPreviewStep = currentStep === previewIndex;
  const isFillStep = !isVariantStep && !isReviewStep && !isPreviewStep;

  const currentStepObj = steps[currentStep];
  const currentSection = isFillStep ? currentSections[currentStepObj?.sectionIndex] : null;
  const signatureParties = selectedDoc && selectedVariant
    ? (getDocumentBody(selectedDoc.id, selectedVariant, legalFormData, disabledFields) || [])
        .filter((block) => block.type === "signatures")
        .flatMap((block) => block.parties || [])
    : [];

  const handleUpdateField = useCallback((key, value) => {
    if (Object.values(MONEY_TO_EXTENSO_KEYS).includes(key)) {
      manualExtensoKeysRef.current.add(key);
    }
    setLegalFormData((prev) => {
      const next = { ...prev, [key]: value };
      const pairedExtensoKey = MONEY_TO_EXTENSO_KEYS[key];
      if (pairedExtensoKey && !manualExtensoKeysRef.current.has(pairedExtensoKey)) {
        const autoWords = moneyToWordsPtBr(value);
        if (autoWords) next[pairedExtensoKey] = autoWords;
      }
      if (key === "area_terreno") return { ...next, _areaTerrenoAuto: false };
      if (TERRAIN_MEASURE_KEYS.includes(key)) {
        const calculatedArea = calculateTerrainArea(next);
        if (calculatedArea && (!next.area_terreno || next._areaTerrenoAuto)) {
          next.area_terreno = calculatedArea;
          next._areaTerrenoAuto = true;
        } else if (!calculatedArea && next._areaTerrenoAuto) {
          next.area_terreno = "";
        }
      }
      return next;
    });
    if (key.endsWith("_cep")) {
      const digits = String(value || "").replace(/\D/g, "");
      if (digits.length === 8 && lastCepLookedUpRef.current[key] !== digits) {
        lastCepLookedUpRef.current[key] = digits;
        const prefix = key.slice(0, -4);
        lookupCep(digits).then((found) => {
          if (!found) return;
          setLegalFormData((prev) => {
            if (String(prev[key] || "").replace(/\D/g, "") !== digits) return prev;
            const prevSnapshot = { ...prev };
            const endKey = `${prefix}_endereco`;
            const cidKey = `${prefix}_cidade`;
            const next = { ...prev };
            let changed = false;
            if (found.enderecoBase && !String(prev[endKey] || "").trim()) {
              next[endKey] = found.enderecoBase;
              changed = true;
            }
            if (found.cidadeUf && !String(prev[cidKey] || "").trim()) {
              next[cidKey] = found.cidadeUf;
              changed = true;
            }
            if (changed) {
              showToast.success(`Endereço preenchido pelo CEP (${found.cidadeUf})`, {
                action: {
                  label: "Desfazer",
                  onClick: () => setLegalFormData(prevSnapshot),
                },
              });
            }
            return changed ? next : prev;
          });
        });
      }
    }
    if (showErrors && String(value ?? "").trim()) {
      setStepErrors((previous) => {
        const message = previous[key];
        if (!message || !message.includes("é obrigatório")) return previous;
        const next = { ...previous };
        delete next[key];
        return next;
      });
    }
  }, [setLegalFormData, showErrors]);

  const handleToggleDisabled = (key) => {
    setDisabledFields((prev) => ({ ...prev, [key]: !prev[key] }));
    if (!disabledFields[key]) {
      setLegalFormData((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const toggleExpandParty = (id) => {
    setExpandedParties((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const getFieldError = (key) => {
    if (!showErrors) return null;
    return stepErrors[key] || null;
  };

  const renderSectionFields = (fields, stepColor, requiredKeys = new Set()) => {
    const effectiveFields = fields
      .filter((field) => isFieldVisible(field, legalFormData))
      .map((field) => (requiredKeys.has(field.key)
        ? { ...field, required: true, disableable: false }
        : field));
    const requiredFields = effectiveFields.filter((field) => field.required);
    const optionalFields = effectiveFields.filter((field) => !field.required);
    const enderecoField = effectiveFields.find((f) => f.key.endsWith("_endereco") || f.key.startsWith("endereco_"));
    const cidadeField = effectiveFields.find((f) => f.key.endsWith("_cidade") || f.key.startsWith("cidade_"));
    const handleCepResult = (found, endKey, cidKey) => {
      const prevSnapshot = { ...legalFormData };
      const updates = {};
      if (endKey && found.enderecoBase) updates[endKey] = found.enderecoBase;
      if (cidKey && found.cidadeUf) updates[cidKey] = found.cidadeUf;
      if (Object.keys(updates).length > 0) {
        setLegalFormData((prev) => ({ ...prev, ...updates }));
        showToast.success(`Endereço preenchido pelo CEP (${found.cidadeUf})`, {
          action: {
            label: "Desfazer",
            onClick: () => setLegalFormData(prevSnapshot),
          },
        });
      }
    };
    const renderGrid = (items) => (
      <div className="le-field-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "0 20px" }}>
        {items.map((fieldDef) => (
          <div key={fieldDef.key} id={`field-${fieldDef.key}`}>
            <LegalFieldRenderer
              fieldDef={fieldDef}
              value={legalFormData[fieldDef.key]}
              onChange={handleUpdateField}
              error={getFieldError(fieldDef.key)}
              disabled={requiredKeys.has(fieldDef.key) ? false : disabledFields[fieldDef.key]}
              onToggleDisabled={() => !requiredKeys.has(fieldDef.key) && handleToggleDisabled(fieldDef.key)}
              onFocusField={setActiveFieldKey}
              onLookupCnpj={handleCnpjLookup}
            />
          </div>
        ))}
      </div>
    );

    return (
      <>
        {requiredFields.length > 0 && renderGrid(requiredFields)}
        {optionalFields.length > 0 && (
          <OptionalFieldsDisclosure
            initiallyOpen={optionalFields.some((field) => Boolean(legalFormData[field.key]))}
            stepColor={stepColor}
            count={optionalFields.length}
          >
            {enderecoField && (
              <CepQuickFill
                enderecoKey={enderecoField.key}
                cidadeKey={cidadeField?.key}
                onFill={handleCepResult}
              />
            )}
            {renderGrid(optionalFields)}
          </OptionalFieldsDisclosure>
        )}
      </>
    );
  };

  const handleFillDemo = () => {
    const mockData = generateMockFormData(selectedDoc.id, selectedVariant, currentSections);
    setLegalFormData(mockData);
    setDisabledFields({});
    setStepErrors({});
    setShowErrors(false);
    showToast.success("Dados de demonstração preenchidos! Avance para visualizar o documento.");
  };

  const handleFinalize = async () => {
    if (!userId) {
      showToast.info("Entre na sua conta para salvar e emitir o documento.");
      navigate("login");
      return;
    }
    if (!selectedVariant) {
      showToast.info("Selecione a variação do documento antes de finalizar.");
      setCurrentStep(0);
      return;
    }
    if (!documentType && selectedDoc) {
      setDocumentType?.(selectedDoc);
    }
    setIsFinalizing(true);
    try {
      const variantObj = selectedDoc?.variants?.find((v) => v.id === selectedVariant);
      const resolvedVariant = variantObj
        ? { id: variantObj.id, name: variantObj.name }
        : { id: selectedVariant, name: selectedVariant };
      const docTitle = `${selectedDoc?.name || "Contrato"}${variantObj ? ` — ${variantObj.name}` : ""}`;
      const payloadData = {
        ...legalFormData,
        title: legalFormData.title || docTitle,
      };

      payloadData._templateSnapshot = legalFormData._templateSnapshot || selectedDoc;
      payloadData._disabledFields = disabledFields || {};
      const existing = (userDocuments || []).find(doc => doc.id === editingDocId);
      const options = editingDocId ? await prepareDocumentEdit(existing, payloadData, { legal: true, documentType: selectedDoc.id }) : {};
      if (options === null) return;
      const finalizeMeta = { status: "finalizado", documentType: selectedDoc, variant: resolvedVariant };
      const saved = editingDocId
        ? await updateDocument(editingDocId, payloadData, { ...finalizeMeta, ...options })
        : await saveDocument(payloadData, finalizeMeta);
      if (!saved?.id) throw new Error('O servidor não confirmou o salvamento.');
      setEditingDocId(saved.id); setLegalFormData(saved.legalData || payloadData);
      navigate('preview');
      showToast.success('Documento salvo. Confira a revisão antes de baixar o PDF.');
    } catch (err) {
      console.error("[LegalEditor][ERRO] Finalizar:", err);
      showToast.error("Erro ao gerar o PDF. Tente novamente.");
    } finally {
      setIsFinalizing(false);
    }
  };

  const handleNext = () => {
    if (currentStep === 0 && !selectedVariant) return;
    if (isReviewStep && legalFormData._signatureAtRequestEnabled === "yes") {
      const cpfDigits = String(legalFormData._signatureAtRequestSignerCpf || "").replace(/\D/g, "");
      if (!legalFormData._signatureAtRequestPartyName || !legalFormData._signatureAtRequestSignerName || cpfDigits.length !== 11) {
        showToast.error("Informe a parte representada, o nome e um CPF válido do assinante a rogo.");
        document.getElementById("signature-at-request-options")?.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
    }
    if (isFillStep && currentSection) {
      const sectionFields = currentSection.fields.filter((f) => !disabledFields[f.key] && isFieldVisible(f, legalFormData));
      const validation = validateFields(selectedDoc.id, selectedVariant, legalFormData, disabledFields);
      const sectionErrors = {};
      sectionFields.forEach((f) => {
        if (validation.errors[f.key]) sectionErrors[f.key] = validation.errors[f.key];
      });
      if (isPartySection(currentSection.id)) {
        getPartyInstances(currentSection.fields, currentSection.id)
          .filter((instance) => instance.index > 0 && (expandedParties[`${currentSection.id}_${instance.index}`]
            || instance.fields.some((field) => Boolean(legalFormData[field.key]))))
          .flatMap(getPartyIdentityFields)
          .forEach((field) => {
            if (!legalFormData[field.key] || String(legalFormData[field.key]).trim() === "") {
              sectionErrors[field.key] = `${field.label} é obrigatório para incluir esta pessoa`;
            }
          });
      }
      if (Object.keys(sectionErrors).length > 0) {
        setStepErrors(sectionErrors);
        setShowErrors(true);
        const firstKey = Object.keys(sectionErrors)[0];
        const el = document.getElementById(`field-${firstKey}`);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      setStepErrors({});
      setShowErrors(false);
    }
    setCurrentStep(currentStep + 1);
  };

  const handleJumpToField = useCallback((fieldKey) => {
    if (!fieldKey) return;
    const sectionIdx = currentSections.findIndex((sec) =>
      (sec.fields || []).some((f) => f.key === fieldKey)
    );
    if (sectionIdx >= 0) {
      const targetStep = sectionIdx + 1;
      const partyIdxMatch = fieldKey.match(/^(.+?)_([12])_/);
      if (partyIdxMatch) {
        setExpandedParties((prev) => ({
          ...prev,
          [`${currentSections[sectionIdx].id}_${partyIdxMatch[2]}`]: true,
        }));
      }
      setCurrentStep(targetStep);
      setTimeout(() => {
        const container = document.getElementById(`field-${fieldKey}`);
        if (container) {
          if (typeof container.scrollIntoView === "function") {
            container.scrollIntoView({ behavior: "smooth", block: "center" });
          }
          container.querySelector("input, select, textarea")?.focus();
        }
      }, 120);
    }
  }, [currentSections, setCurrentStep]);

  const handleApplyPersonToInstance = useCallback((personData, targetPrefix, label) => {
    if (!personData) return;
    const prevSnapshot = { ...legalFormData };
    const updates = {};

    if (targetPrefix === "__recebedor") {
      if (personData.nome) updates.nome_recebedor = personData.nome;
      if (personData.cpf) updates.cpf_recebedor = personData.cpf;
    } else if (targetPrefix === "__pagador") {
      if (personData.nome) updates.nome_pagador = personData.nome;
      if (personData.cpf) updates.cpf_pagador = personData.cpf;
    } else {
      for (const fieldKey of PERSON_RECORD_KEYS) {
        const val = personData[fieldKey];
        if (val != null && String(val).trim() !== "") {
          updates[`${targetPrefix}_${fieldKey}`] = val;
        }
      }
    }

    if (Object.keys(updates).length === 0) {
      showToast.info("Este cadastro ainda não tem dados preenchidos.");
      return;
    }

    setLegalFormData((prev) => ({ ...prev, ...updates }));
    showToast.success(`Dados de ${label || "contato"} aplicados em 1 clique.`, {
      action: {
        label: "Desfazer",
        onClick: () => setLegalFormData(prevSnapshot),
      },
    });
  }, [legalFormData, setLegalFormData]);

  const handleSavePartyAsContact = useCallback(async (targetPrefix) => {
    if (!userId) return;
    const payload = {};
    if (targetPrefix === "__recebedor") {
      payload.nome = legalFormData.nome_recebedor || "";
      payload.cpf = legalFormData.cpf_recebedor || "";
    } else if (targetPrefix === "__pagador") {
      payload.nome = legalFormData.nome_pagador || "";
      payload.cpf = legalFormData.cpf_pagador || "";
    } else {
      for (const fieldKey of PERSON_RECORD_KEYS) {
        if (legalFormData[`${targetPrefix}_${fieldKey}`]) {
          payload[fieldKey] = legalFormData[`${targetPrefix}_${fieldKey}`];
        }
      }
    }
    const contactName = String(payload.nome || "").trim();
    if (!contactName) {
      showToast.error("Preencha ao menos o nome antes de salvar o contato.");
      return;
    }
    try {
      const saved = await ClientRecordService.save({
        ownerId: userId,
        kind: "person",
        name: contactName,
        data: payload,
      });
      setSavedContacts((prev) => {
        const filtered = prev.filter((item) => item.id !== saved.id);
        return [saved, ...filtered];
      });
      showToast.success(`${contactName} salvo para próximos documentos.`);
    } catch (err) {
      showToast.error(err?.message || "Não foi possível salvar este contato.");
    }
  }, [legalFormData, userId]);

  const handlePrevious = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
      setShowErrors(false);
    }
  };

  const handleStepClick = (stepIndex) => {
    if (stepIndex > currentStep) return;
    setCurrentStep(stepIndex);
    setShowErrors(false);
  };

  const handleSaveLater = () => {
    if (!selectedDoc) { navigate("dashboard", { replace: true }); return; }
    const variantObj = selectedDoc?.variants?.find((v) => v.id === selectedVariant);
    const draftSnapshot = {
      documentType: selectedDoc, selectedVariant, legalFormData,
      disabledFields, legalStep: currentStep,
    };
    const title = selectedDoc.name + (variantObj ? ` — ${variantObj.name}` : "");
    const now = new Date();
    const dateLabel = now.toLocaleDateString("pt-BR", { day: "numeric", month: "short" });
    const existingDraftIdx = (userDocuments || []).findIndex(
      (d) => d.status === "rascunho" && d.type === "legal" && d.documentType === selectedDoc.id && d._draftOrigin === "legalEditor"
    );
    let updated;
    if (existingDraftIdx >= 0) {
      updated = (userDocuments || []).map((d, i) =>
        i === existingDraftIdx ? {
          ...d,
          title,
          template: variantObj?.name || selectedDoc.name,
          date: dateLabel,
          draft: draftSnapshot,
          updatedAt: now.toISOString(),
        } : d
      );
    } else {
      const code = generateDocumentCode(userDocuments || [], selectedDoc.id);
      const newCard = {
        id: Date.now().toString(36) + Math.random().toString(36).substr(2, 6),
        title, type: "legal", documentType: selectedDoc.id,
        template: variantObj?.name || selectedDoc.name, date: dateLabel,
        status: "rascunho", draft: draftSnapshot, code,
        _draftOrigin: "legalEditor", createdAt: now.toISOString(), updatedAt: now.toISOString(), userId,
      };
      updated = [...(userDocuments || []), newCard];
    }
    setUserDocuments(updated);
    StorageService.saveDocuments(updated, userId);
    triggerLegalSave?.();
    navigate("dashboard", { replace: true });
    showToast.success("Rascunho salvo! Continue de onde parou a qualquer momento.");
  };

  const handleGoHome = async () => {
    const hasDraft = Object.keys(legalFormData).length > 0 || currentStep > 0;
    if (!hasDraft) { navigate("dashboard", { replace: true }); return; }
    const confirmed = await requestConfirm({
      title: "Sair do editor", message: "Deseja salvar o rascunho e sair? Você poderá continuar de onde parou.",
      confirmLabel: "Salvar e sair", cancelLabel: "Continuar editando", danger: false,
    });
    if (confirmed) handleSaveLater();
  };

  const currentVariantObj = selectedDoc?.variants?.find((v) => v.id === selectedVariant);
  const activeClientNotes = [
    ...(selectedDoc?.clientNotes || []),
    ...(selectedDoc?.clientNotesByVariant?.[selectedVariant] || []),
  ];

  const getSectionFilledCount = (sectionId) => {
    if (sectionId === "variant" || sectionId === "review" || sectionId === "preview") return null;
    const sIdx = steps.findIndex(s => s.key === sectionId) - 1;
    if (sIdx < 0 || sIdx >= currentSections.length) return null;
    const section = currentSections[sIdx];
    const activeInstances = isPartySection(section.id)
      ? getPartyInstances(section.fields, section.id)
          .filter((instance) => instance.index === 0
            || expandedParties[`${section.id}_${instance.index}`]
            || instance.fields.some((field) => String(legalFormData[field.key] || "").trim() !== ""))
      : null;
    const activeFields = activeInstances ? activeInstances.flatMap((instance) => instance.fields) : section.fields;
    const additionalIdentityKeys = new Set(activeInstances
      ? activeInstances.filter((instance) => instance.index > 0).flatMap(getPartyIdentityFields).map((field) => field.key)
      : []);
    const essentialFields = activeFields.filter((field) => (
      (field.required || additionalIdentityKeys.has(field.key))
      && (additionalIdentityKeys.has(field.key) || !disabledFields[field.key])
      && isFieldVisible(field, legalFormData)
    ));
    if (essentialFields.length === 0) return null;
    const filled = essentialFields.filter((field) => legalFormData[field.key] && String(legalFormData[field.key]).trim() !== "");
    return { filled: filled.length, total: essentialFields.length };
  };

  const currentFillCount = currentSection ? getSectionFilledCount(currentSection.id) : null;
  const nextLabel = isLastStep ? "Salvar e revisar"
    : isReviewStep ? "Abrir no Canvas"
    : isVariantStep ? "Começar Preenchimento"
    : `Próximo: ${steps[currentStep + 1]?.label || ""}`;

  const renderVariantSelection = () => (
    <div style={{ animation: "fade-in 0.35s ease-out both" }}>
      <div style={{ marginBottom: 28 }}>
        <h2 className="font-display le-title-mobile" style={{ fontSize: 26, fontWeight: 800, marginBottom: 6, color: "var(--text)", letterSpacing: "-0.02em" }}>
          {selectedDoc?.name}
        </h2>
        <p className="le-desc-mobile" style={{ fontSize: 14, color: "var(--text-dim)", lineHeight: 1.6, fontFamily: "var(--font-body)" }}>
          Escolha a variação do documento. Cada opção adapta os campos automaticamente.
        </p>
        {selectedDoc?.legislation && (
          <div style={{ marginTop: 14, padding: "12px 16px", background: "var(--surface)", borderRadius: 12, fontSize: 12, color: "var(--text-muted)", display: "flex", alignItems: "center", gap: 8, fontFamily: "var(--font-body)", border: "1px solid var(--border)" }}>
            <Icon name="Scale" className="w-4 h-4" style={{ color: "var(--teal)", flexShrink: 0 }} />
            {selectedDoc.legislation}
          </div>
        )}
        <button onClick={() => setShowRequirements(true)} aria-label="Ver requisitos do documento" className="le-req-btn"
          style={{ marginTop: 16, padding: "14px 24px", fontSize: 14, fontWeight: 700, fontFamily: "var(--font-body)", borderRadius: 14, background: "rgba(20,184,166,0.1)", border: "1px solid rgba(20,184,166,0.25)", color: "var(--teal)", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 10, minHeight: 48, transition: "all 0.2s ease" }}
          onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(20,184,166,0.16)"; e.currentTarget.style.borderColor = "rgba(20,184,166,0.4)"; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "rgba(20,184,166,0.1)"; e.currentTarget.style.borderColor = "rgba(20,184,166,0.25)"; }}
        >
          <Icon name="ClipboardList" className="w-5 h-5" /> Ver requisitos do documento
        </button>
      </div>
      <div style={{ marginTop: 8, padding: "14px 18px", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, display: "flex", alignItems: "center", gap: 12 }}>
        <Icon name="Info" className="w-5 h-5" style={{ color: "var(--coral)", flexShrink: 0 }} />
        <p style={{ fontSize: 13, color: "var(--text-dim)", margin: 0, fontFamily: "var(--font-body)", lineHeight: 1.5 }}>
          <strong style={{ color: "var(--text)", fontWeight: 700 }}>Não sabe o que precisa?</strong>{" "}Clique acima para ver os requisitos mínimos, essenciais e completos.
        </p>
      </div>
      <VariantSelector variants={selectedDoc?.variants || []} selected={selectedVariant} onSelect={setSelectedVariant} />
      {currentVariantObj && currentSections.length > 0 && (
        <div style={{ marginTop: 24, padding: 20, background: "var(--surface)", borderRadius: 16, border: "1px solid var(--border)" }}>
          <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 14, display: "flex", alignItems: "center", gap: 8, fontFamily: "var(--font-display)", color: "var(--text)" }}>
            <span style={{ fontSize: 20 }}>{currentVariantObj.icon}</span>
            {currentVariantObj.name}
            <Badge variant="teal" style={{ marginLeft: 8 }}>{currentSections.length} seções</Badge>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {currentSections.map((section, i) => (
              <span key={section.id} style={{ fontSize: 12, padding: "6px 14px", background: "var(--surface-2)", borderRadius: 10, color: "var(--text)", display: "flex", alignItems: "center", gap: 6, fontWeight: 500, fontFamily: "var(--font-body)", border: "1px solid var(--border)" }}>
                <span style={{ color: "var(--teal)", fontWeight: 700, fontFamily: "var(--font-display)" }}>{i + 1}</span>
                {section.title}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const renderPartySection = (section, sectionIndex) => {
    const stepColor = steps[sectionIndex + 1]?.color || SECTION_COLORS[0];
    const prefix = section.id;
    const instances = getPartyInstances(section.fields, prefix);
    const hasPartyData = (instance) => instance.fields.some((field) => Boolean(legalFormData[field.key]));
    const activeInstances = instances.filter((instance) => (
      instance.index === 0
      || expandedParties[`${section.id}_${instance.index}`]
      || hasPartyData(instance)
    ));
    const nextInstance = instances.find((instance) => (
      instance.index > 0
      && !expandedParties[`${section.id}_${instance.index}`]
      && !hasPartyData(instance)
    ));

    return (
      <div style={{ animation: "fade-in 0.35s ease-out both" }}>
        <div style={{ marginBottom: 20 }}>
          <h2 className="font-display" style={{ fontSize: 24, fontWeight: 800, marginBottom: 4, color: "var(--text)", letterSpacing: "-0.02em", display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ width: 40, height: 40, borderRadius: 12, background: stepColor.iconBg, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>
              {SECTION_ICON_NAMES[section.icon]
                ? <Icon name={SECTION_ICON_NAMES[section.icon]} className="w-5 h-5" />
                : section.icon || "👤"}
            </span>
            {section.title}
          </h2>
          <p style={{ fontSize: 13, color: "var(--text-dim)", fontFamily: "var(--font-body)", marginLeft: 50 }}>
            Preencha os dados da primeira parte. Se houver outras pessoas, adicione abaixo.
          </p>
        </div>

        {sectionIndex === 0 && <ClientNoteBanner notes={activeClientNotes} />}

        {activeInstances.map((instance) => {
          const instIdx = instance.index;
          const isExpanded = instIdx === 0 || expandedParties[`${section.id}_${instIdx}`];
          if (!isExpanded) {
            return (
              <div key={instIdx} style={{ marginBottom: 12 }}>
                <button
                  onClick={() => toggleExpandParty(`${section.id}_${instIdx}`)}
                  style={{
                    width: "100%", padding: "16px 20px", borderRadius: 14,
                    background: stepColor.bg, border: `1.5px dashed ${stepColor.border}`,
                    cursor: "pointer", display: "flex", alignItems: "center", gap: 12,
                    fontFamily: "var(--font-body)", fontSize: 14, fontWeight: 600,
                    color: stepColor.accent, minHeight: 52,
                    transition: "all 0.2s ease",
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = "var(--surface-2)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = stepColor.bg; }}
                >
                  <Icon name="Edit" className="w-5 h-5" />
                  Editar pessoa {instIdx + 1}
                </button>
              </div>
            );
          }

          return (
            <div key={instIdx} className="le-party-card" style={{ marginBottom: 20 }}>
              <div style={{
                padding: 20, borderRadius: 16, background: "var(--surface)",
                border: `1.5px solid ${stepColor.border}`, position: "relative",
              }}>
                {(() => {
                  const targetPrefix = getInstanceFieldPrefix(instance.fields, prefix, instIdx);
                  const myProfileName = [profile?.nome, profile?.sobrenome].filter(Boolean).join(" ").trim();
                  const myProfileData = (myProfileName || profile?.cpf) ? {
                    nome: myProfileName,
                    cpf: profile?.cpf || "",
                    email: profile?.email || "",
                  } : null;
                  const currentPartyName = targetPrefix === "__recebedor"
                    ? legalFormData.nome_recebedor
                    : targetPrefix === "__pagador"
                    ? legalFormData.nome_pagador
                    : legalFormData[`${targetPrefix}_nome`];

                  return (
                    <>
                      <div style={{
                        display: "flex", alignItems: "center", justifyContent: "space-between",
                        marginBottom: 12, paddingBottom: 12,
                        borderBottom: `1px solid ${stepColor.border}`,
                        gap: 8, flexWrap: "wrap",
                      }}>
                        <span style={{ fontSize: 13, fontWeight: 700, color: stepColor.accent, fontFamily: "var(--font-display)", display: "flex", alignItems: "center", gap: 8 }}>
                          <span style={{ width: 24, height: 24, borderRadius: 8, background: stepColor.iconBg, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 12 }}>
                            {instIdx + 1}
                          </span>
                          {section.title} {instIdx + 1}
                        </span>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                          {currentPartyName && userId && (
                            <button
                              type="button"
                              onClick={() => handleSavePartyAsContact(targetPrefix)}
                              style={{ padding: "5px 10px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--surface-2)", color: "var(--teal)", fontSize: 11.5, fontWeight: 700, cursor: "pointer" }}
                            >
                              Salvar contato
                            </button>
                          )}
                          {instIdx > 0 && (
                            <button
                              onClick={() => toggleExpandParty(`${section.id}_${instIdx}`)}
                              style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", padding: "6px 10px", borderRadius: 8, fontSize: 12, fontWeight: 600, fontFamily: "var(--font-body)" }}
                              onMouseEnter={(e) => { e.currentTarget.style.color = "var(--coral)"; }}
                              onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-muted)"; }}
                            >
                              Recolher
                            </button>
                          )}
                        </div>
                      </div>

                      {(myProfileData || savedContacts.length > 0) && (
                        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
                          <span style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                            1 clique:
                          </span>
                          {myProfileData && (
                            <button
                              type="button"
                              onClick={() => handleApplyPersonToInstance(myProfileData, targetPrefix, "seus dados")}
                              style={{ padding: "4px 10px", borderRadius: 999, border: "1px solid rgba(59,114,93,0.3)", background: "rgba(59,114,93,0.08)", color: "var(--teal)", fontSize: 11.5, fontWeight: 700, cursor: "pointer" }}
                            >
                              Usar meus dados
                            </button>
                          )}
                          {savedContacts.slice(0, 3).map((contact) => (
                            <button
                              key={contact.id}
                              type="button"
                              onClick={() => handleApplyPersonToInstance(contact.data, targetPrefix, contact.name)}
                              style={{ padding: "4px 10px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--surface-2)", color: "var(--text)", fontSize: 11.5, fontWeight: 600, cursor: "pointer" }}
                            >
                              {contact.name}
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  );
                })()}
                {renderSectionFields(
                  instance.fields,
                  stepColor,
                  instIdx > 0 ? new Set(getPartyIdentityFields(instance).map((field) => field.key)) : undefined,
                )}
              </div>
            </div>
          );
        })}

        {nextInstance && (
          <button
            onClick={() => toggleExpandParty(`${section.id}_${nextInstance.index}`)}
            style={{
              width: "100%", padding: "14px 20px", borderRadius: 14,
              background: "transparent", border: `2px dashed ${stepColor.border}`,
              cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 10,
              fontFamily: "var(--font-body)", fontSize: 14, fontWeight: 600,
              color: stepColor.accent, minHeight: 48,
              transition: "all 0.2s ease",
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = stepColor.bg; e.currentTarget.style.borderColor = stepColor.accent; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.borderColor = stepColor.border; }}
          >
            <Icon name="Plus" className="w-5 h-5" />
            Adicionar outra pessoa
          </button>
        )}
      </div>
    );
  };

  const renderRegularSection = (section, sectionIndex) => {
    const stepColor = steps[sectionIndex + 1]?.color || SECTION_COLORS[0];

    return (
      <div style={{ animation: "fade-in 0.35s ease-out both" }}>
        <div style={{ marginBottom: 20 }}>
          <h2 className="font-display" style={{ fontSize: 24, fontWeight: 800, marginBottom: 4, color: "var(--text)", letterSpacing: "-0.02em", display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ width: 40, height: 40, borderRadius: 12, background: stepColor.iconBg, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>
              {SECTION_ICON_NAMES[section.icon]
                ? <Icon name={SECTION_ICON_NAMES[section.icon]} className="w-5 h-5" />
                : section.icon || "📄"}
            </span>
            {section.title}
          </h2>
          {section.subtitle && (
            <p style={{ fontSize: 13, color: "var(--text-dim)", fontFamily: "var(--font-body)", marginLeft: 50 }}>
              {section.subtitle}
            </p>
          )}
        </div>

        {sectionIndex === 0 && <ClientNoteBanner notes={activeClientNotes} />}

        <div className="le-section-card" style={{
          padding: 20, borderRadius: 16, background: "var(--surface)",
          border: `1.5px solid ${stepColor.border}`,
        }}>
          {renderSectionFields(section.fields, stepColor)}
        </div>
      </div>
    );
  };

  const renderFillForm = () => {
    if (!currentSection) return null;
    if (isPartySection(currentSection.id)) {
      return renderPartySection(currentSection, currentStepObj.sectionIndex);
    }
    return renderRegularSection(currentSection, currentStepObj.sectionIndex);
  };

  const renderReview = () => {
    const generatedReviewBlocks = getDocumentBody(selectedDoc?.id, selectedVariant, legalFormData, disabledFields) || [];
    const activeReviewBlocks = (Array.isArray(legalFormData._customCanvasBlocks) && legalFormData._customCanvasBlocks.length > 0)
      ? legalFormData._customCanvasBlocks
      : generatedReviewBlocks;
    const reviewIssues = reviewDocument({
      data: legalFormData,
      template: selectedDoc,
      variantId: selectedVariant,
      blocks: activeReviewBlocks,
      disabledFields,
    });

    return (
    <div style={{ animation: "fade-in 0.35s ease-out both" }}>
      <div style={{ marginBottom: 24 }}>
        <h2 className="font-display" style={{ fontSize: 26, fontWeight: 800, marginBottom: 6, color: "var(--text)", letterSpacing: "-0.02em" }}>
          Revise os Dados
        </h2>
        <p style={{ fontSize: 14, color: "var(--text-dim)", fontFamily: "var(--font-body)", lineHeight: 1.5 }}>
          Verifique se tudo está correto antes de gerar o documento
        </p>
      </div>
      <Card style={{ padding: 20, marginBottom: 20, border: "1px solid var(--border)", borderRadius: 16, background: "var(--surface)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 52, height: 52, borderRadius: 14, background: "rgba(20,184,166,0.12)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <Icon name={selectedDoc?.icon} className="w-6 h-6" style={{ color: "var(--teal)" }} />
          </div>
          <div>
            <h3 style={{ fontWeight: 700, fontSize: 17, fontFamily: "var(--font-display)", color: "var(--text)", margin: 0 }}>{selectedDoc?.name}</h3>
            <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 4 }}>
              <Badge variant="teal">{currentVariantObj?.icon} {currentVariantObj?.name}</Badge>
              <span style={{ fontSize: 12, color: "var(--text-muted)", fontFamily: "var(--font-body)" }}>
                {Object.keys(legalFormData).filter((k) => !k.startsWith("_") && legalFormData[k] && String(legalFormData[k]).trim() !== "").length} campos preenchidos
              </span>
            </div>
          </div>
        </div>
      </Card>
      {currentSections.map((section) => {
        const filledFields = section.fields.filter((f) => !disabledFields[f.key] && legalFormData[f.key] && legalFormData[f.key].trim() !== "");
        if (filledFields.length === 0) return null;
        return (
          <Card key={section.id} style={{ padding: 20, marginBottom: 16, border: "1px solid var(--border)", borderRadius: 16, background: "var(--surface)" }}>
            <h4 style={{ fontSize: 13, fontWeight: 700, color: "var(--teal)", marginBottom: 14, paddingBottom: 10, borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", gap: 8, fontFamily: "var(--font-display)", letterSpacing: "0.03em", textTransform: "uppercase" }}>
              <Icon name="Folder" className="w-4 h-4" /> {section.title}
            </h4>
            <div className="le-review-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14 }}>
              {filledFields.map((f) => (
                <div key={f.key}>
                  <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", marginBottom: 3, fontFamily: "var(--font-body)", fontWeight: 600, letterSpacing: "0.04em" }}>{f.label}</div>
                  <div style={{ fontSize: 14, fontWeight: 500, wordBreak: "break-word", fontFamily: "var(--font-body)", color: "var(--text)", lineHeight: 1.4 }}>{legalFormData[f.key]}</div>
                </div>
              ))}
            </div>
          </Card>
        );
      })}
      <Card style={{ padding: 20, marginTop: 20, marginBottom: 16, border: "1px solid var(--border)", borderRadius: 16, background: "var(--surface)" }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 12, marginBottom: 16 }}>
          <div style={{ width: 40, height: 40, borderRadius: 12, background: "rgba(165,135,55,0.12)", color: "var(--gold)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <Icon name="Edit" className="w-5 h-5" />
          </div>
          <div>
            <h4 style={{ margin: "0 0 4px", fontSize: 15, fontWeight: 700, color: "var(--text)", fontFamily: "var(--font-display)" }}>Espaço para assinaturas</h4>
            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: "var(--text-dim)", fontFamily: "var(--font-body)" }}>Escolha o tamanho das linhas que serão impressas no documento.</p>
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
          {[
            { value: "standard", title: "Padrão", description: "Duas assinaturas lado a lado quando houver espaço." },
            { value: "large", title: "Assinatura grande", description: "Uma linha larga e exclusiva para cada assinante." },
          ].map((option) => {
            const selected = (legalFormData._signatureLayout || "standard") === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={selected}
                onClick={() => handleUpdateField("_signatureLayout", option.value)}
                style={{ textAlign: "left", padding: 16, borderRadius: 12, border: `2px solid ${selected ? "var(--gold)" : "var(--border)"}`, background: selected ? "rgba(165,135,55,0.08)" : "var(--surface-2)", color: "var(--text)", cursor: "pointer", minHeight: 92 }}
              >
                <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 700, fontFamily: "var(--font-display)" }}>
                  <span aria-hidden="true" style={{ width: 16, height: 16, borderRadius: "50%", border: `2px solid ${selected ? "var(--gold)" : "var(--text-muted)"}`, boxShadow: selected ? "inset 0 0 0 3px var(--surface), inset 0 0 0 8px var(--gold)" : "none" }} />
                  {option.title}
                </span>
                <span style={{ display: "block", marginTop: 7, fontSize: 12, lineHeight: 1.45, color: "var(--text-dim)", fontFamily: "var(--font-body)" }}>{option.description}</span>
              </button>
            );
          })}
        </div>
      </Card>
      <Card id="signature-at-request-options" style={{ padding: 20, marginBottom: 16, border: "1px solid var(--border)", borderRadius: 16, background: "var(--surface)" }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 300px" }}>
            <h4 style={{ margin: "0 0 5px", fontSize: 15, fontWeight: 700, color: "var(--text)", fontFamily: "var(--font-display)" }}>Assinatura a rogo</h4>
            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: "var(--text-dim)", fontFamily: "var(--font-body)" }}>Use quando uma das partes não souber ou não puder assinar. O documento identificará quem assina e em nome de quem.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={legalFormData._signatureAtRequestEnabled === "yes"}
            onClick={() => handleUpdateField("_signatureAtRequestEnabled", legalFormData._signatureAtRequestEnabled === "yes" ? "no" : "yes")}
            style={{ border: "none", borderRadius: 999, padding: "10px 16px", minHeight: 42, cursor: "pointer", fontWeight: 700, fontSize: 13, background: legalFormData._signatureAtRequestEnabled === "yes" ? "var(--gold)" : "var(--surface-2)", color: legalFormData._signatureAtRequestEnabled === "yes" ? "#fff" : "var(--text-dim)", boxShadow: "inset 0 0 0 1px var(--border)" }}
          >
            {legalFormData._signatureAtRequestEnabled === "yes" ? "Ativada" : "Adicionar"}
          </button>
        </div>
        {legalFormData._signatureAtRequestEnabled === "yes" && (
          <div style={{ marginTop: 18, paddingTop: 18, borderTop: "1px solid var(--border)", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
            <label style={{ display: "grid", gap: 6, fontSize: 12, fontWeight: 700, color: "var(--text-dim)" }}>
              Parte que será representada
              <select
                value={signatureParties.findIndex((party) => party.name === legalFormData._signatureAtRequestPartyName && party.role === legalFormData._signatureAtRequestPartyRole)}
                onChange={(event) => {
                  const party = signatureParties[Number(event.target.value)];
                  handleUpdateField("_signatureAtRequestPartyName", party?.name || "");
                  handleUpdateField("_signatureAtRequestPartyRole", party?.role || "");
                }}
                style={{ width: "100%", minHeight: 44, padding: "10px 12px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface-2)", color: "var(--text)", fontSize: 14 }}
              >
                <option value="-1">Selecione a parte</option>
                {signatureParties.map((party, index) => <option key={`${party.role}-${index}`} value={index}>{party.name} — {party.role}</option>)}
              </select>
            </label>
            <label style={{ display: "grid", gap: 6, fontSize: 12, fontWeight: 700, color: "var(--text-dim)" }}>
              Motivo
              <select value={legalFormData._signatureAtRequestReason || "não poder assinar"} onChange={(event) => handleUpdateField("_signatureAtRequestReason", event.target.value)} style={{ width: "100%", minHeight: 44, padding: "10px 12px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface-2)", color: "var(--text)", fontSize: 14 }}>
                <option value="não poder assinar">Não pode assinar</option>
                <option value="não saber assinar">Não sabe assinar</option>
              </select>
            </label>
            <label style={{ display: "grid", gap: 6, fontSize: 12, fontWeight: 700, color: "var(--text-dim)" }}>
              Nome de quem assinará a rogo
              <input value={legalFormData._signatureAtRequestSignerName || ""} onChange={(event) => handleUpdateField("_signatureAtRequestSignerName", event.target.value)} placeholder="Nome completo" style={{ width: "100%", minHeight: 44, padding: "10px 12px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface-2)", color: "var(--text)", fontSize: 14 }} />
            </label>
            <label style={{ display: "grid", gap: 6, fontSize: 12, fontWeight: 700, color: "var(--text-dim)" }}>
              CPF de quem assinará a rogo
              <input value={legalFormData._signatureAtRequestSignerCpf || ""} onChange={(event) => handleUpdateField("_signatureAtRequestSignerCpf", event.target.value)} placeholder="000.000.000-00" inputMode="numeric" style={{ width: "100%", minHeight: 44, padding: "10px 12px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface-2)", color: "var(--text)", fontSize: 14 }} />
            </label>
            <div style={{ gridColumn: "1 / -1", padding: 12, borderRadius: 10, background: "rgba(165,135,55,0.08)", border: "1px solid rgba(165,135,55,0.22)", color: "var(--text-dim)", fontSize: 12.5, lineHeight: 1.5 }}>
              O PDF incluirá a declaração “assinante a rogo”, a parte representada, o motivo, o CPF do assinante e duas testemunhas. Confirme com o cartório os requisitos específicos do ato.
            </div>
          </div>
        )}
      </Card>
      <DocumentReviewPanel issues={reviewIssues} onFixField={handleJumpToField} />

      {reviewIssues.length === 0 && (
        <div style={{ marginTop: 12, padding: 14, background: "rgba(16,185,129,0.08)", borderRadius: 12, display: "flex", alignItems: "center", gap: 10, border: "1px solid rgba(16,185,129,0.18)" }}>
          <Icon name="CheckCircle" className="w-5 h-5" style={{ color: "var(--success)", flexShrink: 0 }} />
          <span style={{ fontSize: 14, color: "var(--success)", fontWeight: 600, fontFamily: "var(--font-body)" }}>Todos os campos obrigatórios estão preenchidos</span>
        </div>
      )}
    </div>
    );
  };

  const renderPreview = () => {
    const generatedBody = getDocumentBody(selectedDoc?.id, selectedVariant, legalFormData, disabledFields) || [];
    const customBlocks = Array.isArray(legalFormData._customCanvasBlocks) && legalFormData._customCanvasBlocks.length > 0
      ? legalFormData._customCanvasBlocks
      : null;
    const activeBlocks = customBlocks || generatedBody;

    return (
      <div style={{ animation: "fade-in 0.35s ease-out both" }}>
        <div style={{ marginBottom: 18 }}>
          <h2 className="font-display" style={{ fontSize: 26, fontWeight: 800, marginBottom: 4, color: "var(--text)", letterSpacing: "-0.02em" }}>
            Canvas do Documento (Edição Final)
          </h2>
          <p style={{ fontSize: 13.5, color: "var(--text-dim)", fontFamily: "var(--font-body)", margin: 0 }}>
            Clique diretamente em qualquer título, cláusula ou parágrafo na folha A4 abaixo para editar, reordenar ou adicionar novas cláusulas antes de gerar o PDF.
          </p>
        </div>

        <DocumentCanvas
          mode="document"
          blocks={activeBlocks}
          isCustomEdited={Boolean(customBlocks)}
          onChangeBlocks={(nextBlocks) => handleUpdateField("_customCanvasBlocks", nextBlocks)}
          onResetToGenerated={() => {
            handleUpdateField("_customCanvasBlocks", null);
            showToast.info("Canvas restaurado com o texto original gerado pelo formulário.");
          }}
          legislation={legalFormData._customLegislation ?? selectedDoc?.legislation}
          onChangeLegislation={(val) => handleUpdateField("_customLegislation", val)}
          fieldMetaMap={fieldMetaMap}
          activeFieldKey={activeFieldKey}
          onFieldClick={(key) => {
            handleJumpToField(key);
            setActiveFieldKey(key);
          }}
          signatureLayout={legalFormData._signatureLayout || "standard"}
          signatureAtRequest={
            legalFormData._signatureAtRequestEnabled === "yes"
              ? {
                  enabled: true,
                  partyName: legalFormData._signatureAtRequestPartyName,
                  partyRole: legalFormData._signatureAtRequestPartyRole,
                  signerName: legalFormData._signatureAtRequestSignerName,
                  signerCpf: legalFormData._signatureAtRequestSignerCpf,
                  reason: legalFormData._signatureAtRequestReason,
                }
              : null
          }
        />
      </div>
    );
  };

  const renderStepContent = () => {
    if (isVariantStep) return renderVariantSelection();
    if (isReviewStep) return renderReview();
    if (isPreviewStep) return renderPreview();
    return renderFillForm();
  };

  return (
    <div style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", background: "var(--navy)", overflowX: "clip" }}>
      <style>{`
        .le-step-indicator {
          position: relative;
          z-index: 50;
          background: var(--nav-bg, var(--surface));
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          border-bottom: 1px solid var(--border);
        }
        .le-header-inner {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 8px 14px;
          min-height: 52px;
          max-width: 1120px;
          margin: 0 auto;
          gap: 8px;
        }
        .le-header-actions {
          display: flex;
          align-items: center;
          gap: 6px;
          flex-shrink: 0;
        }
        .le-title-block {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
        }
        .le-title-text {
          display: flex;
          flex-direction: column;
          line-height: 1.25;
        }
        .le-title-badge {
          font-size: 11px;
          font-weight: 700;
          color: var(--teal);
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }
        .le-title-main {
          font-size: 14px;
          font-weight: 700;
          color: var(--text);
        }
        .le-step-capsule {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 6px 14px;
          border-radius: 999px;
          background: var(--surface-2);
          border: 1px solid var(--border);
          color: var(--text-dim);
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          white-space: nowrap;
          flex-shrink: 0;
          transition: all 0.15s ease;
        }
        .le-step-capsule:hover {
          border-color: var(--teal);
          color: var(--teal);
        }
        .le-step-dropdown {
          position: absolute;
          top: calc(100% + 8px);
          left: 50%;
          transform: translateX(-50%);
          width: min(340px, 92vw);
          max-height: 380px;
          overflow-y: auto;
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 16px;
          box-shadow: 0 16px 48px -8px rgba(0,0,0,0.28);
          padding: 8px;
          z-index: 100;
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        .le-step-dropdown-item {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 9px 12px;
          border-radius: 10px;
          border: 1px solid transparent;
          background: transparent;
          color: var(--text);
          cursor: pointer;
          text-align: left;
          font-size: 13px;
          font-weight: 500;
          transition: all 0.15s ease;
        }
        .le-step-dropdown-item:hover {
          background: var(--surface-2);
        }
        .le-step-dropdown-item.is-current {
          background: rgba(16,185,129,0.12);
          border-color: rgba(16,185,129,0.3);
          color: var(--teal);
          font-weight: 700;
        }
        .le-step-dropdown-item:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }
        .le-split-preview-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(380px, 540px);
          gap: 28px;
          align-items: start;
        }
        .le-live-preview {
          position: sticky;
          top: 16px;
          min-width: 0;
        }
        .le-content-scroll {
          flex: 1;
          padding: 24px 16px calc(116px + env(safe-area-inset-bottom, 0px));
        }
        .le-centered-container {
          margin: 0 auto;
          width: 100%;
          transition: max-width 0.25s ease;
        }
        .le-section-card {
          padding: 28px 24px;
          border-radius: 20px;
          background: var(--surface);
          border: 1px solid var(--border);
          box-shadow: var(--card-shadow);
        }
        @media (max-width: 900px) {
          .le-split-preview-grid { grid-template-columns: minmax(0, 1fr); }
          .le-live-preview { position: static; }
        }
        @media (max-width: 720px) {
          .le-top-save { display: none !important; }
        }
        @media (max-width: 640px) {
          .le-section-card { padding: 18px 14px !important; border-radius: 16px !important; }
          .le-title-text { display: none !important; }
          .le-header-inner { padding: 8px 10px !important; gap: 6px !important; }
          .le-header-actions { gap: 4px !important; }
          .le-demo-btn { display: none !important; }
          .le-step-capsule { padding: 6px 10px !important; font-size: 11.5px !important; }
          .le-step-dropdown { position: fixed !important; top: 56px !important; left: 12px !important; right: 12px !important; transform: none !important; width: auto !important; }
          .le-title-badge { font-size: 10px !important; }
          .le-title-main { font-size: 13px !important; }
          .le-field-grid { grid-template-columns: 1fr !important; }
          .le-review-grid { grid-template-columns: 1fr !important; }
          .sm-editor-inline { display: none !important; }
          .le-content-scroll { padding: 16px 12px calc(132px + env(safe-area-inset-bottom, 0px)) !important; }
        }
        @media (prefers-reduced-motion: reduce) {
          .le-step-progress-fill { transition: none !important; }
        }
      `}</style>

      {/* ─── Topo Compacto & Elegante (52px unificado, sem faixas duplas) ─── */}
      <header className="le-step-indicator" aria-label="Progresso do documento">
        <div className="le-header-inner">
          {/* Lado Esquerdo: Voltar + Título do Documento */}
          <div className="le-title-block">
            <button
              onClick={() => (isFirstStep ? navigate("templates", { replace: true }) : handlePrevious())}
              aria-label="Voltar"
              style={{
                background: "none",
                border: "none",
                color: "var(--text-muted)",
                cursor: "pointer",
                padding: 6,
                minWidth: 40,
                minHeight: 40,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 10,
              }}
              onMouseEnter={(e) => { e.currentTarget.style.color = "var(--text)"; e.currentTarget.style.background = "var(--surface-2)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-muted)"; e.currentTarget.style.background = "none"; }}
            >
              <Icon name="ChevronLeft" className="w-5 h-5" />
            </button>
            <div className="le-title-text">
              <span className="le-title-badge">
                {selectedDoc?.name || "Contrato"}
              </span>
              <span className="le-title-main">
                {currentStepObj?.label || "Preenchimento"}
              </span>
            </div>
          </div>

          {/* Centro: Indicador Interativo de Etapas com Dropdown */}
          <div style={{ position: "relative" }}>
            <button
              type="button"
              className="le-step-capsule"
              aria-expanded={showStepList}
              aria-label="Selecionar etapa do documento"
              onClick={() => setShowStepList((prev) => !prev)}
            >
              <span>Etapa {currentStep + 1} de {steps.length}</span>
              <Icon
                name="ChevronDown"
                className="w-3.5 h-3.5"
                style={{ transform: showStepList ? "rotate(180deg)" : "none", transition: "transform 0.15s ease" }}
              />
            </button>

            {showStepList && (
              <div id="le-step-grid" className="le-step-dropdown" aria-label="Todas as etapas do documento">
                {steps.map((step, idx) => {
                  const isCurrent = idx === currentStep;
                  const isLocked = idx > currentStep;
                  const isSectionComplete = idx < currentStep;

                  return (
                    <button
                      key={step.key}
                      type="button"
                      disabled={isLocked}
                      onClick={() => {
                        handleStepClick(idx);
                        setShowStepList(false);
                      }}
                      className={`le-step-dropdown-item ${isCurrent ? "is-current" : ""}`}
                    >
                      <span style={{
                        width: 22,
                        height: 22,
                        borderRadius: "50%",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 11,
                        fontWeight: 800,
                        background: isCurrent ? "var(--teal)" : isSectionComplete ? "rgba(16,185,129,0.15)" : "var(--surface-3)",
                        color: isCurrent ? "#fff" : isSectionComplete ? "var(--teal)" : "var(--text-muted)",
                      }}>
                        {isSectionComplete ? "✓" : idx + 1}
                      </span>
                      <span style={{ flex: 1 }}>{step.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Lado Direito: Ações Diretas */}
          <div className="le-header-actions">
            {/* Botão de Preenchimento por IA */}
            <button
              type="button"
              onClick={() => setShowAIAssistant((prev) => !prev)}
              title="Preencher com Inteligência Artificial"
              aria-label="Abrir preenchimento por IA"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                minHeight: 36,
                padding: "6px 12px",
                borderRadius: 999,
                border: "1.5px solid rgba(16,185,129,0.35)",
                background: showAIAssistant ? "var(--teal)" : "rgba(16,185,129,0.12)",
                color: showAIAssistant ? "#fff" : "var(--teal)",
                fontSize: 12,
                fontWeight: 800,
                cursor: "pointer",
                whiteSpace: "nowrap",
                transition: "all 0.15s ease",
              }}
            >
              <Icon name="Wand2" className="w-3.5 h-3.5" />
              <span className="sm-editor-inline">Preencher com IA</span>
            </button>

            {/* Alternar Folha A4 ao vivo */}
            {!isPreviewStep && (
              <button
                type="button"
                onClick={() => setSplitPreview((prev) => !prev)}
                title={splitPreview ? "Fechar prévia da folha A4" : "Visualizar folha A4 ao vivo"}
                aria-label={splitPreview ? "Fechar prévia do documento A4" : "Abrir prévia do documento A4"}
                aria-pressed={splitPreview}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  minHeight: 36,
                  padding: "6px 12px",
                  borderRadius: 999,
                  border: splitPreview ? "1.5px solid var(--teal)" : "1px solid var(--border)",
                  background: splitPreview ? "rgba(16,185,129,0.12)" : "var(--surface-2)",
                  color: splitPreview ? "var(--teal)" : "var(--text-dim)",
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  transition: "all 0.15s ease",
                }}
              >
                <Icon name="Columns" className="w-3.5 h-3.5" />
                <span className="sm-editor-inline">{splitPreview ? "Fechar A4" : "Ver A4"}</span>
              </button>
            )}

            {/* Demo rápida para testes locais */}
            {import.meta.env.DEV && (
              <button
                type="button"
                className="le-demo-btn"
                onClick={handleFillDemo}
                title="Preencher com dados de teste"
                aria-label="Preencher com dados de demonstração"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  minHeight: 36,
                  minWidth: 36,
                  borderRadius: 999,
                  border: "1px solid rgba(16,185,129,0.3)",
                  background: "rgba(16,185,129,0.10)",
                  color: "var(--teal)",
                  cursor: "pointer",
                }}
              >
                <Icon name="Wand2" className="w-3.5 h-3.5" />
              </button>
            )}

            {/* Theme Toggle */}
            <ThemeToggle />

            {/* Botão Início */}
            <button
              onClick={handleGoHome}
              aria-label="Ir para o início"
              title="Voltar ao dashboard"
              style={{
                background: "none",
                border: "none",
                color: "var(--text-muted)",
                cursor: "pointer",
                padding: 6,
                minWidth: 38,
                minHeight: 38,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 10,
              }}
              onMouseEnter={(e) => { e.currentTarget.style.color = "var(--text)"; e.currentTarget.style.background = "var(--surface-2)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = "var(--text-muted)"; e.currentTarget.style.background = "none"; }}
            >
              <Icon name="Home" className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Linha Fina de Progresso (2px ultra-discreta na base do topo) */}
        <div
          role="progressbar"
          aria-label="Posição no fluxo do documento"
          aria-valuemin={1}
          aria-valuemax={steps.length || 1}
          aria-valuenow={currentStep + 1}
          aria-valuetext={`Etapa ${currentStep + 1} de ${steps.length}`}
          style={{
            height: 2.5,
            width: "100%",
            background: "var(--surface-2)",
            overflow: "hidden",
          }}
        >
          <div
            className="le-step-progress-fill"
            style={{
              height: "100%",
              width: `${Math.round(((currentStep + 1) / (steps.length || 1)) * 100)}%`,
              background: "var(--teal)",
              transition: "width 0.25s ease",
            }}
          />
        </div>
      </header>

      {/* ─── Área Principal Centralizada & Focada (max-w-2xl no formulário) ─── */}
      <main ref={contentRef} className="le-content-scroll">
        <div
          className="le-centered-container"
          style={{
            maxWidth: splitPreview && !isPreviewStep && !isMobileViewport ? 1380 : 700,
          }}
        >
          {/* Caixa de Entrada Inteligente de IA (Quando Ativada) */}
          {showAIAssistant && (
            <div
              style={{
                marginBottom: 24,
                animation: "fade-up 0.22s ease-out both",
              }}
            >
              <div
                style={{
                  background: "var(--surface)",
                  border: "1.5px solid rgba(16,185,129,0.35)",
                  borderRadius: 18,
                  padding: "20px 22px",
                  boxShadow: "0 10px 30px -4px rgba(16,185,129,0.15)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontSize: 18 }}>✨</span>
                    <strong style={{ fontSize: 14.5, color: "var(--text)" }}>Preenchimento Automático por IA</strong>
                    <span style={{ fontSize: 11, background: "rgba(16,185,129,0.12)", color: "var(--teal)", padding: "2px 8px", borderRadius: 999, fontWeight: 700 }}>
                      Linguagem Natural
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAIAssistant(false)}
                    style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 16 }}
                  >
                    ✕
                  </button>
                </div>
                <p style={{ margin: "0 0 12px", fontSize: 13, color: "var(--text-dim)", lineHeight: 1.5 }}>
                  Cole uma mensagem de WhatsApp, resumo do negócio ou anotação. A IA detectará nomes, CPFs, valores e dados do bem:
                </p>

                {/* Sugestões rápidas de prompt */}
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
                  {[
                    { label: "🚗 Veículo / Carro", text: "Venda de veículo Honda Civic 2021 pelo vendedor Marcos Oliveira CPF 529.982.247-25 para o comprador Rafael Santos CPF 111.444.777-35 pelo valor de 95 mil reais à vista via PIX." },
                    { label: "🏠 Imóvel Residencial", text: "Compra e venda de imóvel residencial de Carlos Alberto Silva CPF 390.533.447-05 para Mariana Costa CPF 714.287.938-60 no valor de R$ 350.000,00 com pagamento parcelado." },
                    { label: "📱 Equipamento", text: "Venda de equipamento profissional por Paulo Ferreira CPF 529.982.247-25 para Lucas Lima CPF 111.444.777-35 no valor de 12 mil à vista." },
                  ].map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => { setAiPromptInput(chip.text); setAiSuggestions([]); }}
                      style={{
                        padding: "5px 12px",
                        borderRadius: 999,
                        border: "1px solid var(--border)",
                        background: "var(--surface-2)",
                        color: "var(--text)",
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: "pointer",
                        transition: "all 0.15s ease",
                      }}
                      onMouseEnter={(e) => { e.currentTarget.style.borderColor = "var(--teal)"; e.currentTarget.style.color = "var(--teal)"; }}
                      onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.color = "var(--text)"; }}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>

                <textarea
                  rows={3}
                  value={aiPromptInput}
                  onChange={(e) => setAiPromptInput(e.target.value)}
                  placeholder="Ex: Vendi meu carro Fiat Uno 2020 para Carlos Souza CPF 529.982.247-25 por 32 mil à vista..."
                  style={{
                    width: "100%",
                    padding: "12px 14px",
                    borderRadius: 12,
                    border: "1px solid var(--border)",
                    background: "var(--surface-2)",
                    color: "var(--text)",
                    fontSize: 13.5,
                    outline: "none",
                    resize: "vertical",
                    fontFamily: "var(--font-body)",
                    marginBottom: 12,
                  }}
                />
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
                  <label
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "6px 12px",
                      borderRadius: 10,
                      border: "1px dashed var(--teal)",
                      background: "rgba(16,185,129,0.08)",
                      color: "var(--teal)",
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: ocrProgress !== null ? "wait" : "pointer",
                    }}
                  >
                    <Icon name="Camera" className="w-3.5 h-3.5" />
                    <span>
                      {ocrProgress !== null
                        ? `Lendo imagem localmente (${ocrProgress}%)...`
                        : "Ler foto (RG / CNH / CRLV)"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={ocrProgress !== null}
                      onChange={handleOcrFileChange}
                      style={{ display: "none" }}
                    />
                  </label>
                  <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
                    Processamento 100% local no seu aparelho — nenhuma foto sai do dispositivo.
                  </span>
                </div>

                {aiSuggestions.length > 0 && (
                  <div style={{
                    marginBottom: 14,
                    padding: 12,
                    borderRadius: 12,
                    background: "var(--surface-2)",
                    border: "1px solid var(--border)",
                  }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "var(--teal)", marginBottom: 8 }}>
                      Confirme os {aiSuggestions.length} dados detectados antes de aplicar:
                    </div>
                    <div style={{ display: "grid", gap: 8, maxHeight: 220, overflowY: "auto" }}>
                      {aiSuggestions.map((item, idx) => (
                        <label
                          key={item.key}
                          style={{
                            display: "flex",
                            alignItems: "flex-start",
                            gap: 10,
                            padding: "8px 10px",
                            borderRadius: 10,
                            background: "var(--surface)",
                            border: "1px solid var(--border)",
                            cursor: "pointer",
                            fontSize: 12.5,
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={item.selected}
                            onChange={() => setAiSuggestions((prev) => prev.map((s, i) => i === idx ? { ...s, selected: !s.selected } : s))}
                            style={{ marginTop: 3 }}
                          />
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ fontWeight: 700, color: "var(--text)" }}>{item.label}: <span style={{ color: "var(--teal)" }}>{item.value}</span></div>
                            <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>Trecho: “{item.source}”</div>
                            {item.warning && <div style={{ fontSize: 11, color: "var(--coral)", marginTop: 2 }}>{item.warning}</div>}
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={() => { setShowAIAssistant(false); setAiSuggestions([]); }}
                    style={{
                      padding: "9px 16px",
                      borderRadius: 10,
                      border: "1px solid var(--border)",
                      background: "transparent",
                      color: "var(--text-dim)",
                      fontSize: 12.5,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Cancelar
                  </button>
                  {aiSuggestions.length > 0 ? (
                    <button
                      type="button"
                      onClick={handleApplyAiSuggestions}
                      style={{
                        padding: "9px 20px",
                        borderRadius: 10,
                        border: "none",
                        background: "var(--coral)",
                        color: "#fff",
                        fontSize: 13,
                        fontWeight: 800,
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                      }}
                    >
                      <Icon name="Check" className="w-4 h-4" />
                      <span>Aplicar selecionados</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isAiProcessing || !aiPromptInput.trim()}
                      onClick={handleAiSmartFill}
                      style={{
                        padding: "9px 20px",
                        borderRadius: 10,
                        border: "none",
                        background: "var(--teal)",
                        color: "#fff",
                        fontSize: 13,
                        fontWeight: 800,
                        cursor: isAiProcessing ? "not-allowed" : "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        boxShadow: "0 2px 12px rgba(16,185,129,0.35)",
                      }}
                    >
                      <Icon name="Wand2" className="w-4 h-4" />
                      <span>{isAiProcessing ? "Processando..." : "Extrair e Preencher Campos"}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Conteúdo: Formulário Centrado ou Split Preview Desktop */}
          {splitPreview && !isPreviewStep && !isMobileViewport ? (
            <div className="le-split-preview-grid">
              <div>{renderStepContent()}</div>
              <div className="le-live-preview">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                  <span style={{ fontSize: 12, fontWeight: 800, color: "var(--teal)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                    Folha A4 ao Vivo (Interativa)
                  </span>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    {currentStep === reviewIndex && (
                      <button
                        type="button"
                        onClick={handleNext}
                        style={{
                          background: "none",
                          border: "none",
                          color: "var(--gold)",
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        Abrir Canvas →
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setSplitPreview(false)}
                      aria-label="Fechar prévia do documento A4"
                      style={{
                        background: "none",
                        border: "none",
                        color: "var(--text-muted)",
                        fontSize: 12,
                        cursor: "pointer",
                      }}
                    >
                      ✕ Fechar
                    </button>
                  </div>
                </div>
                <DocumentCanvas
                  mode="document"
                  readOnly={true}
                  blocks={
                    (Array.isArray(legalFormData._customCanvasBlocks) && legalFormData._customCanvasBlocks.length > 0
                      ? legalFormData._customCanvasBlocks
                      : getDocumentBody(selectedDoc?.id, selectedVariant, legalFormData, disabledFields)) || []
                  }
                  isCustomEdited={Boolean(
                    Array.isArray(legalFormData._customCanvasBlocks) && legalFormData._customCanvasBlocks.length > 0,
                  )}
                  onChangeBlocks={(nextBlocks) => handleUpdateField("_customCanvasBlocks", nextBlocks)}
                  onResetToGenerated={() => handleUpdateField("_customCanvasBlocks", null)}
                  legislation={legalFormData._customLegislation ?? selectedDoc?.legislation}
                  onChangeLegislation={(val) => handleUpdateField("_customLegislation", val)}
                  fieldMetaMap={fieldMetaMap}
                  activeFieldKey={activeFieldKey}
                  onFieldClick={(key) => {
                    handleJumpToField(key);
                    setActiveFieldKey(key);
                  }}
                  signatureLayout={legalFormData._signatureLayout || "standard"}
                  signatureAtRequest={
                    legalFormData._signatureAtRequestEnabled === "yes"
                      ? {
                          enabled: true,
                          partyName: legalFormData._signatureAtRequestPartyName,
                          partyRole: legalFormData._signatureAtRequestPartyRole,
                          signerName: legalFormData._signatureAtRequestSignerName,
                          signerCpf: legalFormData._signatureAtRequestSignerCpf,
                          reason: legalFormData._signatureAtRequestReason,
                        }
                      : null
                  }
                />
              </div>
            </div>
          ) : (
            <div>{renderStepContent()}</div>
          )}
        </div>
      </main>

      <div ref={bottomNavRef}>
        <BottomNavigation
          onBack={() => (isFirstStep ? navigate("templates", { replace: true }) : handlePrevious())}
          onNext={isLastStep ? handleFinalize : handleNext}
          isFirstStep={isFirstStep}
          isLastStep={isLastStep}
          nextLabel={isLastStep && isFinalizing ? "Salvando..." : nextLabel}
          onSaveLater={handleSaveLater}
          showBackOnFirstStep
          backLabel="Modelos"
          extraContent={
            <div style={{ fontSize: 12, color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, fontFamily: "var(--font-body)" }}>
              {isFillStep && currentFillCount && (
                <span aria-live="polite">
                  Essenciais desta etapa: {currentFillCount.filled}/{currentFillCount.total}
                </span>
              )}
              <SaveIndicator status={saveStatus} lastSaved={lastSaved} />
            </div>
          }
        />
      </div>

      <ConfirmDialog {...confirmState} onConfirm={handleConfirm} onCancel={handleCancel} />
      {splitPreview && !isPreviewStep && isMobileViewport && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Prévia da folha A4"
          className="canvas-fullscreen-backdrop"
          onClick={() => setSplitPreview(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 90,
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-end",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              height: "88dvh",
              background: "var(--surface)",
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              borderTop: "1px solid var(--border)",
              boxShadow: "0 -12px 40px rgba(0,0,0,0.22)",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
            }}
          >
            <div className="sheet-mobile-handle" />
            <div style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "4px 16px 12px",
              borderBottom: "1px solid var(--border)",
            }}>
              <span style={{ fontSize: 13, fontWeight: 800, color: "var(--teal)" }}>
                Folha A4 ao Vivo
              </span>
              <button
                type="button"
                onClick={() => setSplitPreview(false)}
                aria-label="Fechar prévia do documento A4"
                style={{
                  background: "var(--surface-2)",
                  border: "1px solid var(--border)",
                  borderRadius: 999,
                  padding: "6px 12px",
                  color: "var(--text)",
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                ✕ Fechar
              </button>
            </div>
            <div style={{ flex: 1, overflowY: "auto", padding: "16px 12px", background: "var(--navy)" }}>
              <DocumentCanvas
                mode="document"
                readOnly={true}
                blocks={
                  (Array.isArray(legalFormData._customCanvasBlocks) && legalFormData._customCanvasBlocks.length > 0
                    ? legalFormData._customCanvasBlocks
                    : getDocumentBody(selectedDoc?.id, selectedVariant, legalFormData, disabledFields)) || []
                }
                legislation={legalFormData._customLegislation ?? selectedDoc?.legislation}
                fieldMetaMap={fieldMetaMap}
                activeFieldKey={activeFieldKey}
                onFieldClick={(key) => {
                  setSplitPreview(false);
                  handleJumpToField(key);
                  setActiveFieldKey(key);
                }}
                signatureLayout={legalFormData._signatureLayout || "standard"}
              />
            </div>
            <div style={{
              padding: "10px 16px calc(10px + env(safe-area-inset-bottom, 0px))",
              borderTop: "1px solid var(--border)",
              background: "var(--surface)",
            }}>
              <button
                type="button"
                onClick={() => setSplitPreview(false)}
                style={{
                  width: "100%",
                  height: 44,
                  borderRadius: 12,
                  border: "none",
                  background: "var(--coral-gradient)",
                  color: "#fff",
                  fontSize: 13.5,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Voltar para {currentStepObj?.label || "formulário"}
              </button>
            </div>
          </div>
        </div>
      )}
      {showRequirements && (
        <RequirementsModal doc={selectedDoc} variant={currentVariantObj} onClose={() => setShowRequirements(false)} />
      )}
    </div>
  );
};

export default LegalEditorPage;
