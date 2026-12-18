import React, { useCallback, useState } from "react";
import { useApp } from "../context/AppContext";
import { Icon } from "../components/Icons";
import { AppNavbar, ConfirmDialog } from "../components/UI";
import { usePDF } from "../hooks/usePDF";
import { useConfirm } from "../hooks/useConfirm";
import {
  CHECKOUT_PAYMENT_METHODS,
  CheckoutErrorAlert,
  CheckoutOrderSummary,
  CheckoutPayButton,
  CheckoutPaymentMethodsCard,
  CheckoutSecurityBadge,
  PaymentSuccessScreen,
  PaymentWaitingScreen,
  checkoutKeyframes,
  checkoutStyles,
  useCheckoutFlow,
  usePaidDocumentEditFlow,
  useStartCheckoutPayment,
} from "../features/checkout";
import showToast from "../utils/toast";
import { getDocumentById } from "../data/legalDocuments";
import { DocumentAccessService } from "../services/DocumentAccessService";

const PAYMENT_MOCK_ENABLED = import.meta.env.DEV && import.meta.env.VITE_ENABLE_PAYMENT_MOCK === "true";
const S = checkoutStyles;
const KEYFRAMES = checkoutKeyframes;

const CheckoutPage = () => {
  const {
    navigate,
    selectedTemplate,
    setSelectedTemplate,
    formData,
    setFormData,
    email,
    checkoutComplete,
    setCheckoutComplete,
    documentType,
    setDocumentType,
    legalFormData,
    setLegalFormData,
    setSelectedVariant,
    saveDocument,
    updateDocument,
    editingDocId,
    setEditingDocId,
    userId,
    setUserDocuments,
  } = useApp();

  const [selectedPayment, setSelectedPayment] = useState("pix");
  const { generatePDF } = usePDF();
  const { confirmState, requestConfirm, handleConfirm, handleCancel } = useConfirm();

  const restoreDocument = useCallback((doc) => {
    if (!doc) return;
    if (doc.type === "legal") {
      const legalType = getDocumentById(doc.documentType) || {
        id: doc.documentType,
        name: doc.documentTypeName || "Documento Jurídico",
      };
      setDocumentType(legalType);
      setSelectedVariant(doc.variantId || doc.variant?.id || doc.variant || null);
      setLegalFormData(doc.legalData || {});
    } else {
      setDocumentType(null);
      setFormData(doc.formData || {});
      setSelectedTemplate(doc.template || (doc.templateId ? {
        id: doc.templateId,
        name: doc.templateName || "Modelo",
      } : null));
    }
  }, [setDocumentType, setFormData, setLegalFormData, setSelectedTemplate, setSelectedVariant]);

  const {
    isProcessing,
    setIsProcessing,
    isCheckingPayment,
    paymentError,
    setPaymentError,
    pendingPayment,
    completedDocument,
    clearPendingPayment,
    persistPendingPayment,
    checkPendingPayment,
    handleOpenPendingCheckout,
  } = useCheckoutFlow({
    userId,
    checkoutComplete,
    setCheckoutComplete,
    setEditingDocId,
    setUserDocuments,
    restoreDocument,
  });

  const isLegalDocument = !!documentType;
  const price = "R$ 9,90";

  const { handlePaidDocumentEdit } = usePaidDocumentEditFlow({
    isLegalDocument,
    documentType,
    editingDocId,
    userId,
    updateDocument,
    requestConfirm,
    setCheckoutComplete,
    setEditingDocId,
    setPaymentError,
    setUserDocuments,
    clearPendingPayment,
  });

  const { handlePayment } = useStartCheckoutPayment({
    isLegalDocument,
    formData,
    legalFormData,
    editingDocId,
    userId,
    email,
    saveDocument,
    updateDocument,
    setCheckoutComplete,
    setEditingDocId,
    setIsProcessing,
    setPaymentError,
    persistPendingPayment,
    handlePaidDocumentEdit,
    paymentMockEnabled: PAYMENT_MOCK_ENABLED,
  });

  const getDisplayEmail = () => email || "seu e-mail";
  const getDocumentTitle = () => {
    if (isLegalDocument) return documentType?.name || "Documento Jur\u00eddico";
    return formData.nome || "Curr\u00edculo";
  };
  const getDocumentTypeLabel = () =>
    isLegalDocument ? "Documento Jur\u00eddico" : "Curr\u00edculo";

  const handleGoToDashboard = () => {
    setCheckoutComplete(false);
    setEditingDocId(null);
    navigate("dashboard", { replace: true });
  };

  const handleDownloadPDF = async () => {
    try {
      if (!completedDocument?.id) {
        showToast.error("Não foi possível identificar o documento liberado. Volte ao dashboard e tente novamente.");
        return;
      }

      await DocumentAccessService.authorizeDownload(completedDocument.id);

      if (completedDocument.type === "legal") {
        const completedType = getDocumentById(completedDocument.documentType) || {
          id: completedDocument.documentType,
          name: completedDocument.documentTypeName || "Documento Jurídico",
        };
        await generatePDF({
          type: "GENERATE_LEGAL",
          documentCode: completedDocument.code, revision: completedDocument.revision,
          formData: completedDocument.legalData || {},
          docType: completedType,
          disabledFields: completedDocument.disabledFields || {},
          variantId: completedDocument.variantId || completedDocument.variant?.id || completedDocument.variant || null,
        });
      } else {
        const completedTemplate = completedDocument.template || (completedDocument.templateId ? {
          id: completedDocument.templateId,
          name: completedDocument.templateName || "Modelo",
        } : null);
        await generatePDF({
          type: "GENERATE_RESUME",
          documentCode: completedDocument.code, revision: completedDocument.revision,
          formData: completedDocument.formData || {},
          template: completedTemplate,
        });
      }
    } catch {
      showToast.error("Erro ao gerar PDF. Tente novamente.");
    }
  };
  if (checkoutComplete) {
    return (
      <PaymentSuccessScreen
        styles={S}
        keyframes={KEYFRAMES}
        documentTypeLabel={getDocumentTypeLabel()}
        displayEmail={getDisplayEmail()}
        onGoToDashboard={handleGoToDashboard}
        onDownloadPDF={handleDownloadPDF}
      />
    );
  }

  /* MAIN CHECKOUT */
  if (pendingPayment) {
    return (
      <PaymentWaitingScreen
        styles={S}
        keyframes={KEYFRAMES}
        paymentError={paymentError}
        isCheckingPayment={isCheckingPayment}
        onGoToDashboard={handleGoToDashboard}
        onOpenPendingCheckout={handleOpenPendingCheckout}
        canOpenPendingCheckout={Boolean(pendingPayment?.initPoint)}
        onCheckPendingPayment={() => checkPendingPayment()}
      />
    );
  }

  const documentTitleFull = isLegalDocument
    ? documentType?.name || "Documento Jurídico"
    : `Currículo — ${selectedTemplate?.name || "Modelo"}`;

  return (
    <div style={S.page}>
      <style>{KEYFRAMES}</style>

      {/* ── Navbar ── */}
      <AppNavbar
        title={`Checkout — ${
          isLegalDocument ? "Documento Jurídico" : "Currículo"
        }`}
        leftAction={
          <button
            onClick={() => navigate("preview", { replace: true })}
            aria-label="Voltar ao preview"
            style={S.backBtn}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = "var(--text)";
              e.currentTarget.style.background = "var(--surface-2)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = "var(--text-dim)";
              e.currentTarget.style.background = "none";
            }}
            onFocus={(e) => {
              e.currentTarget.style.outline = "2px solid var(--coral)";
              e.currentTarget.style.outlineOffset = "2px";
            }}
            onBlur={(e) => {
              e.currentTarget.style.outline = "none";
            }}
          >
            <Icon name="ChevronLeft" className="w-5 h-5" />
          </button>
        }
      />

      {/* ── Content ── */}
      <div
        style={{
          ...S.container,
          animation: "ck-fadeSlideUp 0.45s cubic-bezier(0.4, 0, 0.2, 1) both",
          marginTop: 40,
        }}
      >
        {/* ── Order Summary Card ── */}
        <CheckoutOrderSummary
          styles={S}
          documentTitle={documentTitleFull}
          documentSubtitle={getDocumentTitle()}
        />

        <CheckoutPaymentMethodsCard
          styles={S}
          methods={CHECKOUT_PAYMENT_METHODS}
          selectedPayment={selectedPayment}
          onSelectPayment={setSelectedPayment}
        />

        {/* ── Pay Button ── */}
        <CheckoutPayButton
          styles={S}
          price={price}
          isProcessing={isProcessing}
          onPay={handlePayment}
        />

        <CheckoutErrorAlert message={paymentError} />

        <CheckoutSecurityBadge styles={S} />
      </div>

      <ConfirmDialog
        {...confirmState}
        onConfirm={handleConfirm}
        onCancel={handleCancel}
      />
    </div>
  );
};

export default CheckoutPage;
