// @vitest-environment jsdom
import React, { useState } from 'react';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { DocumentCanvas } from './DocumentCanvas';

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  vi.stubGlobal('requestAnimationFrame', (callback) => callback());
});
afterEach(cleanup);
function Editor() {
  const [blocks, setBlocks] = useState([
    { type: 'paragraph', text: 'Texto selecionado' },
    { type: 'clause', number: 'PRIMEIRA', title: 'Primeiro', text: 'Outra cláusula' },
  ]);
  return <DocumentCanvas blocks={blocks} onChangeBlocks={setBlocks} />;
}
it('abre o modal, formata a seleção e mantém o resultado ao concluir', async () => {
  render(<Editor />);
  fireEvent.click(screen.getByText('Editar canvas em tela inteira'));
  expect(screen.getByRole('dialog')).toHaveAttribute('open');
  const field = screen.getAllByRole('textbox').find((el) => el.value === 'Texto selecionado');
  field.setSelectionRange(0, 5);
  fireEvent.click(screen.getAllByText('Negrito')[0]);
  await waitFor(() => expect(field.value).toBe('**Texto** selecionado'));
  field.setSelectionRange(10, 21);
  fireEvent.click(screen.getAllByText('Itálico')[0]);
  await waitFor(() => expect(field.value).toBe('**Texto** *selecionado*'));
  fireEvent.click(screen.getByText('Concluir edição'));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByText('Texto').tagName).toBe('STRONG');
  expect(screen.getByText('selecionado').tagName).toBe('EM');
});
it('move blocos com as setas e preserva a ordem ao reabrir', () => {
  render(<Editor />);
  fireEvent.click(screen.getByText('Editar canvas em tela inteira'));
  fireEvent.click(screen.getAllByRole('textbox').find((el) => el.value === 'Texto selecionado'));
  fireEvent.click(screen.getByTitle('Mover para baixo'));
  fireEvent.click(screen.getByText('Concluir edição'));
  fireEvent.click(screen.getByText('Editar canvas em tela inteira'));
  const fields = screen.getAllByRole('textbox');
  expect(fields.findIndex((el) => el.value === 'Outra cláusula')).toBeLessThan(fields.findIndex((el) => el.value === 'Texto selecionado'));
});
