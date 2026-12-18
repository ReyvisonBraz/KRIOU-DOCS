/**
 * ============================================
 * KRIOU DOCS — Template Studio Service
 * ============================================
 * Motor dinâmico de modelos de contrato.
 * - Mantém apenas "Compra e Venda" ativo por padrão no protótipo inicial.
 * - Permite ao Painel Administrador editar cláusulas, seções, campos,
 *   variantes, base legal, ativar/desativar modelos ou criar novos modelos.
 * - Estrutura JSON flat por documento (pronta para coleção `contract_templates` no Firestore).
 */

import compraVenda from "../data/documents/compra-venda.js";
import locacao from "../data/documents/locacao.js";
import procuracao from "../data/documents/procuracao.js";
import doacao from "../data/documents/doacao.js";
import recibo from "../data/documents/recibo.js";
import uniaoEstavel from "../data/documents/uniao-estavel.js";
import autorizacaoViagem from "../data/documents/autorizacao-viagem.js";
import comodato from "../data/documents/comodato.js";
import permuta from "../data/documents/permuta.js";
import prestacaoServicos from "../data/documents/prestacao-servicos.js";

let publishedTemplates = [];
const STORAGE_KEY = "kriou_template_studio_v1";

// Protótipo focado: apenas Compra e Venda ativo inicialmente
const DEFAULT_ACTIVE_IDS = new Set(["compra-venda"]);

export const SEED_LEGAL_DOCUMENTS = [
  compraVenda,
  locacao,
  procuracao,
  doacao,
  recibo,
  uniaoEstavel,
  autorizacaoViagem,
  comodato,
  permuta,
  prestacaoServicos,
];

function cloneDeep(value) {
  return JSON.parse(JSON.stringify(value));
}

function getStorage() {
  if (typeof window !== "undefined" && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

function readStore() {
  const storage = getStorage();
  if (!storage) return { overrides: {}, customModels: [], activeIds: ["compra-venda"] };
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return { overrides: {}, customModels: [], activeIds: ["compra-venda"] };
    }
    const parsed = JSON.parse(raw);
    return {
      overrides: parsed?.overrides && typeof parsed.overrides === "object" ? parsed.overrides : {},
      customModels: Array.isArray(parsed?.customModels) ? parsed.customModels : [],
      activeIds: Array.isArray(parsed?.activeIds) ? parsed.activeIds : ["compra-venda"],
    };
  } catch {
    return { overrides: {}, customModels: [], activeIds: ["compra-venda"] };
  }
}

function writeStore(store) {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(store));
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("kriou:templates-updated"));
    }
  } catch (err) {
    console.error("[TemplateService] Erro ao salvar modelos:", err);
  }
}

function mergeTemplateWithOverride(baseDoc, override, isActive) {
  const base = cloneDeep(baseDoc);
  if (!override) {
    return {
      ...base,
      available: isActive,
      _isCustomized: false,
    };
  }

  return {
    ...base,
    ...override,
    id: base.id,
    available: typeof override.available === "boolean" ? override.available : isActive,
    variants: Array.isArray(override.variants) ? override.variants : base.variants,
    commonSections: Array.isArray(override.commonSections) ? override.commonSections : base.commonSections,
    variantSections: override.variantSections
      ? { ...(base.variantSections || {}), ...override.variantSections }
      : base.variantSections,
    documentBody: override.documentBody
      ? { ...(base.documentBody || {}), ...override.documentBody }
      : base.documentBody,
    _isCustomized: true,
    _updatedAt: override._updatedAt || null,
  };
}

export const TemplateService = {
  /**
   * Lista todos os modelos (seeds + personalizados pelo Admin).
   */
  applyPublished(rows) {
    publishedTemplates = rows.map(row => ({...row.definition, _publishedRevision: row.revision}));
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('kriou:templates-updated'));
  },
  getAllTemplates({ includeDrafts = false } = {}) {
    const localStore = readStore();
    const store = includeDrafts
      ? localStore
      : {
          overrides: {},
          customModels: [],
          activeIds: publishedTemplates.length ? [...DEFAULT_ACTIVE_IDS] : localStore.activeIds,
        };
    const activeSet = new Set(store.activeIds || Array.from(DEFAULT_ACTIVE_IDS));

    const mergedSeeds = SEED_LEGAL_DOCUMENTS.map((seed) => {
      const published = publishedTemplates.find(template => template.id === seed.id);
      const override = store.overrides[seed.id] || published;
      const isActive = activeSet.has(seed.id);
      return mergeTemplateWithOverride(seed, override, isActive);
    });

    const custom = (store.customModels || []).map((model) => ({
      ...cloneDeep(model),
      available: activeSet.has(model.id),
      _isCustomModel: true,
      _isCustomized: true,
    }));

    const remoteCustom = publishedTemplates.filter(model => !SEED_LEGAL_DOCUMENTS.some(seed => seed.id === model.id) && !custom.some(draft => draft.id === model.id));
    return [...mergedSeeds, ...custom, ...remoteCustom];
  },

  /**
   * Retorna apenas os modelos ativos para o catálogo do cliente.
   * No protótipo inicial, retorna apenas Compra e Venda (a menos que o Admin ative outros).
   */
  getActiveTemplates() {
    return this.getAllTemplates().filter((doc) => doc.available);
  },

  /**
   * Busca um modelo específico por ID (já com customizações do Admin aplicadas).
   */
  getTemplateById(id, options = {}) {
    if (!id) return null;
    return this.getAllTemplates(options).find((doc) => doc.id === id) || null;
  },

  /**
   * Salva alterações em um modelo existente ou customizado.
   */
  saveTemplate(updatedTemplate) {
    if (!updatedTemplate?.id) {
      throw new Error("ID do modelo é obrigatório para salvar.");
    }

    const store = readStore();
    const isSeed = SEED_LEGAL_DOCUMENTS.some((s) => s.id === updatedTemplate.id);
    const activeSet = new Set(store.activeIds || ["compra-venda"]);

    if (typeof updatedTemplate.available === "boolean") {
      if (updatedTemplate.available) activeSet.add(updatedTemplate.id);
      else activeSet.delete(updatedTemplate.id);
    }

    store.activeIds = Array.from(activeSet);

    if (isSeed) {
      store.overrides[updatedTemplate.id] = {
        ...cloneDeep(updatedTemplate),
        _updatedAt: new Date().toISOString(),
      };
    } else {
      const idx = store.customModels.findIndex((m) => m.id === updatedTemplate.id);
      const payload = {
        ...cloneDeep(updatedTemplate),
        _updatedAt: new Date().toISOString(),
      };
      if (idx >= 0) store.customModels[idx] = payload;
      else store.customModels.push(payload);
    }

    writeStore(store);
    return this.getTemplateById(updatedTemplate.id, {includeDrafts: true});
  },

  /**
   * Ativa ou desativa um modelo no catálogo principal.
   */
  setTemplateActive(id, active) {
    const store = readStore();
    const activeSet = new Set(store.activeIds || ["compra-venda"]);
    if (active) activeSet.add(id);
    else activeSet.delete(id);
    store.activeIds = Array.from(activeSet);

    if (store.overrides[id]) {
      store.overrides[id].available = active;
    }
    writeStore(store);
    return this.getTemplateById(id, {includeDrafts: true});
  },

  /**
   * Cria um novo modelo de contrato a partir do Painel Admin (clonando estrutura base ou do zero).
   */
  createTemplate({ name, description, legislation, baseTemplateId = "compra-venda" }) {
    const store = readStore();
    const slug = String(name || "novo-contrato")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || `contrato-${Date.now()}`;

    const id = store.customModels.some((m) => m.id === slug) || SEED_LEGAL_DOCUMENTS.some((s) => s.id === slug)
      ? `${slug}-${Date.now().toString(36).slice(-4)}`
      : slug;

    const base = this.getTemplateById(baseTemplateId) || cloneDeep(compraVenda);
    const defaultVariantId = "padrao";
    const sourceVariantId = base.defaultVariant || base.variants?.[0]?.id || "imovel";

    const newModel = {
      id,
      name: name?.trim() || "Novo Modelo de Contrato",
      description: description?.trim() || "Modelo personalizado criado no Painel Administrador",
      icon: "FileText",
      available: true,
      legislation: legislation?.trim() || "Código Civil Brasileiro (Lei nº 10.406/2002)",
      defaultVariant: defaultVariantId,
      variants: [
        {
          id: defaultVariantId,
          name: "Padrão",
          description: description?.trim() || "Versão principal do contrato",
          icon: "📄",
        },
      ],
      commonSections: cloneDeep(base.commonSections || []),
      variantSections: {
        [defaultVariantId]: cloneDeep(base.variantSections?.[sourceVariantId] || []),
      },
      documentBody: {
        [defaultVariantId]: cloneDeep(base.documentBody?.[sourceVariantId] || [
          { type: "title", text: (name || "CONTRATO PARTICULAR").toUpperCase() },
          { type: "paragraph", text: "Pelo presente instrumento particular, as partes qualificadas celebram o presente contrato mediante as cláusulas e condições a seguir." },
          { type: "clause", number: "PRIMEIRA", title: "DO OBJETO", text: "Constitui objeto do presente instrumento {descricao_imovel?}." },
          { type: "clause", number: "SEGUNDA", title: "DO VALOR E PAGAMENTO", text: "Pelo objeto deste contrato, ajusta-se o valor total de {valor_total}, a ser pago da seguinte forma: {forma_pagamento}." },
          { type: "closing", text: "E, por estarem assim justas e contratadas, assinam o presente instrumento em 2 (duas) vias de igual teor." },
          { type: "date", text: "{cidade_contrato}, {data_assinatura}." },
          {
            type: "signatures",
            parties: [
              { role: "PARTE 1", fieldKey: "vendedor_0_nome" },
              { role: "PARTE 2", fieldKey: "comprador_0_nome" },
            ],
          },
          { type: "witnesses", count: 2 },
        ]),
      },
      _isCustomModel: true,
      _updatedAt: new Date().toISOString(),
    };

    store.customModels.push(newModel);
    const activeSet = new Set(store.activeIds || ["compra-venda"]);
    activeSet.add(id);
    store.activeIds = Array.from(activeSet);
    writeStore(store);

    return this.getTemplateById(id, {includeDrafts: true});
  },

  /**
   * Restaura um modelo padrão (seed) para sua configuração original de fábrica.
   */
  resetTemplate(id) {
    const store = readStore();
    delete store.overrides[id];
    writeStore(store);
    return this.getTemplateById(id, {includeDrafts: true});
  },

  /**
   * Remove um modelo customizado criado pelo Admin.
   */
  deleteCustomTemplate(id) {
    const store = readStore();
    store.customModels = (store.customModels || []).filter((m) => m.id !== id);
    store.activeIds = (store.activeIds || []).filter((activeId) => activeId !== id);
    writeStore(store);
  },
};

export default TemplateService;
