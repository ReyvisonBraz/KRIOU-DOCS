import { expect, it } from 'vitest';
import { reviewDocument, parseDocumentMoney, documentFieldsFingerprint } from './review';
const template = { commonSections: [{ fields: [{ key: 'nome', label: 'Nome', required: true }] }] };
it('permite salvar incompletos mas identifica pendências para emissão', () => {
  const issues = reviewDocument({ template, data: { cpf: '111.111.111-11', valor_total: 'R$ 1.000,00', valor_sinal: 'R$ 2.000,00' } });
  expect(issues.map(issue => issue.code)).toEqual(expect.arrayContaining(['required', 'cpf', 'deposit']));
});
it('identifica datas inválidas e ordem invertida', () => {
  expect(reviewDocument({ data: { data_inicio: '2026-10-20', data_fim: '2026-10-19', data_assinatura: '2026-02-30' } }).map(issue => issue.code)).toEqual(expect.arrayContaining(['date-order', 'date-invalid']));
});
it('não cobra campos desativados e aceita CPF válido', () => {
  expect(reviewDocument({ template, data: { cpf: '529.982.247-25' }, disabledFields: { nome: true } })).toEqual([]);
});
it('detecta texto sem resolver e campos alterados depois da revisão do canvas', () => {
  const data = { nome: 'Ana', _customCanvasBlocks: [{ text: '{variavel}' }] };
  const fingerprint = documentFieldsFingerprint(data);
  expect(reviewDocument({ data: { ...data, nome: 'Maria', _canvasFieldsFingerprint: fingerprint }, blocks: data._customCanvasBlocks }).map(issue => issue.code)).toEqual(expect.arrayContaining(['variable', 'canvas-stale']));
});
it('detecta CPF duplicado entre partes, prazo invertido, colchete não preenchido e divergência por extenso', () => {
  const issues = reviewDocument({
    variantId: 'imovel',
    data: {
      vendedor_0_cpf: '529.982.247-25',
      comprador_0_cpf: '529.982.247-25',
      vendedor_0_estado_civil: 'Casado(a)',
      prazo_inicio: '2026-10-10',
      prazo_fim: '2026-10-01',
      forma_pagamento: 'Com Sinal + Parcelas',
      valor_recibo: 'R$ 3.500,00',
      valor_extenso: 'dois mil reais',
    },
    blocks: [{ text: 'Comprador [comprador_0_nome]' }],
  });
  expect(issues.map(i => i.code)).toEqual(
    expect.arrayContaining([
      'duplicate-party-doc',
      'date-order',
      'missing-bracket-token',
      'spouse-consent-check',
      'signal-missing',
      'amount-words-mismatch',
    ])
  );
});
it.each([['R$ 1.234,56',1234.56],['1.000',1000],['120.50',120.5],['',null]])('interpreta %s sem confundir centavos', (input, expected) => expect(parseDocumentMoney(input)).toBe(expected));
