import { validateCpf, validateCnpj, validateCpfOrCnpj } from '../../utils/validation';
import { moneyToWordsPtBr, MONEY_TO_EXTENSO_KEYS } from './numberToWordsPtBr';
import { isFieldVisible } from './fieldVisibility';
export function parseDocumentMoney(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  let text = String(value || '').replace(/[^\d,.-]/g, '');
  if (!text) return null;
  if (text.includes(',')) text = text.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(text)) text = text.replace(/\./g, '');
  const number = Number(text); return Number.isFinite(number) ? number : null;
}

const normalizeWordsCompare = (value) =>
  String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/,/g, ' ')
    .replace(/\be\b/g, ' ')
    .replace(/\bum mil\b/g, 'mil')
    .replace(/\s+/g, ' ')
    .trim();

const DATE_ORDER_PAIRS = [
  ['data_inicio', 'data_fim'],
  ['data_inicio_contrato', 'data_fim_contrato'],
  ['prazo_inicio', 'prazo_fim'],
  ['prazo_inicio_com', 'prazo_fim_com'],
  ['data_ida_nac', 'data_volta_nac'],
  ['data_ida_int', 'data_volta_int'],
  ['data_inicio_uniao_diss', 'data_fim_uniao'],
];

const OPPOSITE_CPF_PAIRS = [
  ['vendedor_0_cpf', 'comprador_0_cpf'],
  ['vendedor_cpf', 'comprador_cpf'],
  ['locador_cpf', 'locatario_cpf'],
  ['contratante_cpf', 'contratado_cpf'],
  ['doador_cpf', 'donatario_cpf'],
  ['cpf_recebedor', 'cpf_pagador'],
];

export function reviewDocument({ data = {}, template, variantId, blocks = [], disabledFields = {} }) {
  const issues = [];
  const add = (code, field, message, severity = 'warning') => issues.push({ code, field, message, severity });
  const fields = [...(template?.commonSections || []), ...(template?.variantSections?.[variantId] || [])].flatMap(section => section.fields || []).filter(field => !field.visibleInVariants || field.visibleInVariants.includes(variantId));
  for (const field of fields) {
    if (disabledFields[field.key] || !isFieldVisible(field, data)) continue;
    if (field.required && !String(data[field.key] ?? '').trim()) add('required', field.key, `Preencha ${field.label}.`, 'error');
  }
  const fieldByKey = Object.fromEntries(fields.map((f) => [f.key, f]));
  for (const [key, value] of Object.entries(data)) {
    if (key.startsWith('_') || disabledFields[key] || !String(value || '').trim()) continue;
    const fieldDef = fieldByKey[key];
    if (fieldDef && !isFieldVisible(fieldDef, data)) continue;
    if (fieldDef?.type === 'cpf_cnpj') {
      if (!validateCpfOrCnpj(String(value))) add('cpf_cnpj', key, `Confira o CPF/CNPJ em ${fieldDef.label || key.replace(/_/g, ' ')}.`, 'error');
    } else if (fieldDef?.type === 'cnpj' || /(^|_)cnpj$/.test(key)) {
      if (!validateCnpj(String(value))) add('cnpj', key, `Confira o CNPJ em ${fieldDef?.label || key.replace(/_/g, ' ')}.`, 'error');
    } else if (/(^|_)cpf$/.test(key) && !validateCpf(String(value))) {
      add('cpf', key, `Confira o CPF em ${fieldDef?.label || key.replace(/_/g, ' ')}.`, 'error');
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) {
      const date = new Date(`${value}T12:00:00Z`);
      if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) add('date-invalid', key, `A data em ${key.replace(/_/g, ' ')} é inválida.`, 'error');
    }
    const party = key.match(/^(.+_\d+)_nome$/);
    if (party && value && !data[`${party[1]}_cpf`] && !data[`${party[1]}_cnpj`]) add('party-cpf', `${party[1]}_cpf`, 'Há uma parte identificada pelo nome, mas sem CPF/CNPJ. Confira os dados antes de emitir.');
  }
  for (const [cpfA, cpfB] of OPPOSITE_CPF_PAIRS) {
    if (disabledFields[cpfA] || disabledFields[cpfB]) continue;
    const digitsA = String(data[cpfA] || '').replace(/\D/g, '');
    const digitsB = String(data[cpfB] || '').replace(/\D/g, '');
    if ((digitsA.length === 11 || digitsA.length === 14) && digitsA === digitsB) {
      add('duplicate-party-doc', cpfB, 'Os documentos (CPF/CNPJ) informados para as duas partes opostas são idênticos. Confira se não houve repetição.', 'error');
    }
  }
  const total = parseDocumentMoney(data.valor_total), deposit = parseDocumentMoney(data.valor_sinal);
  if (total !== null && total <= 0) add('total', 'valor_total', 'O valor total deve ser maior que zero.', 'error');
  if (total !== null && deposit !== null && deposit > total) add('deposit', 'valor_sinal', 'O sinal não pode ser maior que o valor total.', 'error');
  if (data.forma_pagamento === 'Com Sinal + Parcelas' && !disabledFields.valor_sinal && !String(data.valor_sinal || '').trim()) {
    add('signal-missing', 'valor_sinal', 'A forma de pagamento inclui sinal, mas o valor do sinal ainda não foi preenchido.');
  }
  for (const [moneyKey, wordsKey] of Object.entries(MONEY_TO_EXTENSO_KEYS)) {
    if (disabledFields[moneyKey] || disabledFields[wordsKey]) continue;
    const rawMoney = data[moneyKey];
    const rawWords = String(data[wordsKey] || '').trim();
    if (!rawMoney || !rawWords) continue;
    const expected = moneyToWordsPtBr(rawMoney);
    if (expected && normalizeWordsCompare(expected) !== normalizeWordsCompare(rawWords)) {
      add('amount-words-mismatch', wordsKey, `O valor por extenso em "${fields.find(f => f.key === wordsKey)?.label || wordsKey}" parece divergir do valor numérico (${expected}).`);
    }
  }
  if ((['imovel', 'terreno'].includes(variantId) || ['compra-venda', 'doacao'].includes(template?.id))
    && ((data.vendedor_0_estado_civil === 'Casado(a)' && !String(data.vendedor_1_nome || '').trim())
      || (data.doador_estado_civil === 'Casado(a)' && !String(data.vendedor_1_nome || data.conjuge_nome || '').trim()))) {
    add('spouse-consent-check', 'vendedor_0_estado_civil', 'Parte casada em transação de bem: verifique se é necessária a inclusão/outorga do cônjuge (art. 1.647 do Código Civil).');
  }
  for (const [start, end] of DATE_ORDER_PAIRS) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(data[start] || '') && /^\d{4}-\d{2}-\d{2}$/.test(data[end] || '') && data[end] < data[start]) add('date-order', end, 'A data final está anterior à data inicial.', 'error');
  }
  const text = JSON.stringify(blocks);
  if (/\{[a-zA-Z_][a-zA-Z_\d]*\??\}/.test(text)) add('variable', null, 'O texto contém variáveis não preenchidas. Confira o canvas.', 'error');
  if (/\[([a-z][a-z0-9]*(?:_[a-z0-9]+)+)\]/.test(text)) add('missing-bracket-token', null, 'Há campos obrigatórios sem preenchimento marcados entre colchetes no texto do documento.', 'error');
  if (/Digite o conteúdo|Novo parágrafo|NOVA CLÁUSULA|Digite o texto complementar/i.test(text)) add('placeholder', null, 'Há texto de exemplo ou instrução de preenchimento no documento.');
  if (data._customCanvasBlocks && !data._canvasFieldsFingerprint) add('canvas-check', null, 'Este documento tem texto personalizado. Confira se ele corresponde aos dados informados.');
  if (data._customCanvasBlocks && data._canvasFieldsFingerprint && data._canvasFieldsFingerprint !== documentFieldsFingerprint(data)) add('canvas-stale', null, 'Os campos mudaram após a última conferência do texto personalizado. Revise o canvas.');
  return issues;
}
export function documentFieldsFingerprint(data) {
  const entries = Object.entries(data || {}).filter(([key]) => !key.startsWith('_')).sort(([a],[b]) => a.localeCompare(b));
  return JSON.stringify(entries);
}
