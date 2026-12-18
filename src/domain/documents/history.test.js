import { expect, it } from 'vitest';
import { compareDocumentVersions, diffWordsPtBr } from './history';
it('mostra inclusão, alteração e remoção inclusive no canvas', () => {
  const before = { title: 'Antes', legal_data: { nome: 'Ana', cpf: '123', _controle: 'ignorado', _customCanvasBlocks: [{ text: 'Original' }] } };
  const after = { title: 'Depois', legal_data: { nome: 'Ana', cidade: 'Belém', _controle: 'outro', _customCanvasBlocks: [{ text: 'Novo texto' }] } };
  const changes = compareDocumentVersions(before, after);
  expect(changes).toEqual(expect.arrayContaining([
    expect.objectContaining({ path: 'title', before: 'Antes', after: 'Depois' }),
    expect.objectContaining({ path: 'legal_data.cpf', before: '123', after: '' }),
    expect.objectContaining({ path: 'legal_data.cidade', before: '', after: 'Belém' }),
    expect.objectContaining({ path: 'legal_data._customCanvasBlocks.0.text', before: 'Original', after: 'Novo texto' }),
  ]));
  expect(changes).toHaveLength(4);
});
it('não inventa diferenças por ordem de propriedades', () => {
  expect(compareDocumentVersions({ legal_data: { nome: 'Ana', cpf: '123' } }, { legal_data: { cpf: '123', nome: 'Ana' } })).toEqual([]);
});
it('não mostra o snapshot interno inteiro do modelo como alteração dos dados do cliente', () => {
  const before = { legal_data: { nome: 'Ana', _templateSnapshot: { id: 'modelo-1', documentBody: { sections: [{ text: 'Cláusula original' }] } } } };
  const after = { legal_data: { nome: 'Ana', _templateSnapshot: { id: 'modelo-1', documentBody: { sections: [{ text: 'Cláusula atualizada' }] } } } };
  expect(compareDocumentVersions(before, after)).toEqual([]);
});
it('calcula diff inline de palavras preservando trechos contínuos', () => {
  expect(diffWordsPtBr('Rua antiga 100', 'Rua nova 100')).toEqual([
    { value: 'Rua ', type: 'equal' },
    { value: 'antiga ', type: 'removed' },
    { value: 'nova ', type: 'added' },
    { value: '100', type: 'equal' },
  ]);
  expect(diffWordsPtBr('Rua antiga', 'Novo endereço')).toEqual([
    { value: 'Rua antiga', type: 'removed' },
    { value: 'Novo endereço', type: 'added' },
  ]);
});
