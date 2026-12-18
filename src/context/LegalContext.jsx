/**
 * ============================================
 * KRIOU DOCS - Legal Context
 * ============================================
 * Gerencia documentos juridicos: tipo, variante,
 * campos do formulario e auto-save.
 *
 * RESPONSABILIDADES:
 * - Document type selection (ex: compra-venda, locacao)
 * - Variant selection (ex: com garantia, sem garantia)
 * - Formulario do documento juridico (legalFormData)
 * - Auto-save de draft (via useAutoSave hook)
 * - Campos desabilitados (disabledFields — para variantes especificas)
 * - Steps do wizard juridico (legalStep)
 *
 * FLUXO DE SELECAO:
 *   1. Usuario seleciona tipo → selectDocumentType(tipo)
 *   2. Usuario seleciona variante → setSelectedVariant(var)
 *   3. Campos aparecem com base na variante
 *   4. Preenchimento → useAutoSave → StorageService.saveDraft
 *
 * LOGS: Prefixo [LegalContext] para facilitar filtragem.
 *
 * @module context/LegalContext
 */

import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from "react";
import { INITIAL_LEGAL_FORM_DATA, LEGAL_DOCUMENT_TYPES } from "../data/constants";
import { DocumentService } from "../services/DocumentService";
import StorageService from "../utils/storage";
import { sanitizeFormData } from "../utils/sanitization";
import { useAutoSave } from "../hooks/useAutoSave";
import { hasMeaningfulLegalDraft } from "../domain/documents/drafts";

const LegalContext = createContext(null);

export const LegalProvider = ({ children, userId, isLoading, onSaveStatus }) => {
  const [documentType, setDocumentType]       = useState(null);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [legalFormData, setLegalFormData]     = useState(INITIAL_LEGAL_FORM_DATA);
  const [disabledFields, setDisabledFields]   = useState({});
  const [legalStep, setLegalStep]             = useState(0);

  // Ref que impede auto-save durante carregamento inicial
  const isReadyRef = useRef(false);

  useEffect(() => {
    if (!isLoading) isReadyRef.current = true;
  }, [isLoading]);

  // Funcao de auto-save — persiste localmente e sincroniza com nuvem
  const saveFn = useCallback((data) => {
    if (!isReadyRef.current || !hasMeaningfulLegalDraft(data)) return;
    const payloadWithMeta = {
      ...data,
      ...(documentType?.id ? { _draftDocumentTypeId: documentType.id, _draftDocumentTypeName: documentType.name || null } : {}),
      ...(selectedVariant ? { _draftVariantId: selectedVariant } : {}),
    };
    const sanitized = sanitizeFormData(payloadWithMeta);
    StorageService.saveDraft(sanitized, userId, "legal");
    DocumentService.saveDraft(userId, "legal", sanitized, legalStep).catch(() => {});
  }, [userId, legalStep, documentType, selectedVariant]);

  const { saveStatus, triggerSave } = useAutoSave(legalFormData, saveFn);

  // Repassa saveStatus ao UIContext (AppContext) para exibicao global
  useEffect(() => {
    onSaveStatus?.(saveStatus);
  }, [saveStatus, onSaveStatus]);

  const updateLegalField = useCallback((field, value) => {
    setLegalFormData((prev) => ({ ...prev, [field]: value }));
  }, []);

  const selectDocumentType = useCallback((type) => {
    setDocumentType(type);
    setLegalFormData(INITIAL_LEGAL_FORM_DATA);
  }, []);

  const resetLegalForm = useCallback(() => {
    setLegalFormData(INITIAL_LEGAL_FORM_DATA);
    setDocumentType(null);
    setSelectedVariant(null);
    setDisabledFields({});
    setLegalStep(0);
    StorageService.clearDraft(userId, "legal");
    StorageService.clearLegalFormData();
  }, [userId]);

  const value = {
    documentType, setDocumentType,
    selectedVariant, setSelectedVariant,
    legalFormData, setLegalFormData,
    disabledFields, setDisabledFields,
    legalStep, setLegalStep,
    legalDocumentTypes: LEGAL_DOCUMENT_TYPES,
    updateLegalField, selectDocumentType, resetLegalForm,
    triggerSave,
  };

  return <LegalContext.Provider value={value}>{children}</LegalContext.Provider>;
};

export const useLegal = () => {
  const ctx = useContext(LegalContext);
  if (!ctx) throw new Error("[LegalContext] useLegal deve ser usado dentro de LegalProvider");
  return ctx;
};
