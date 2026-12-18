// @vitest-environment jsdom
import React from 'react';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import AdminClientHub from './AdminClientHub';
import { AdminService } from '../services/AdminService';
vi.mock('../services/AdminService', () => ({ AdminService: { getUsers: vi.fn(), getDocuments: vi.fn(), getDocument: vi.fn(), saveDocument: vi.fn(), getDocumentVersions: vi.fn() } }));
const row = { id: 'doc-1', user_id: 'client-1', title: 'Contrato da Ana', code: 'CB-001', type: 'legal', document_type: 'compra-venda', variant_id: 'imovel', legal_data: { vendedor_nome: 'Ana Silva' }, updated_at: '2026-10-27T10:00:00Z' };
beforeEach(() => {
  vi.clearAllMocks();
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  AdminService.getUsers.mockResolvedValue({ users: [{ id: 'client-1', nome: 'Ana', sobrenome: 'Silva', email: 'ana@example.com' }], total: 1 });
  AdminService.getDocuments.mockResolvedValue({ documents: [row], total: 1, page: 1, pageSize: 20 });
  AdminService.getDocument.mockResolvedValue(row);
  AdminService.getDocumentVersions.mockResolvedValue([]);
  AdminService.saveDocument.mockResolvedValue(row);
});
afterEach(cleanup);
it('seleciona o cliente e consulta documentos por proprietário e busca', async () => {
  render(<AdminClientHub />);
  fireEvent.click(await screen.findByRole('button', { name: /Ana Silva/ }));
  fireEvent.change(screen.getByLabelText('Buscar documentos por código ou dados'), { target: { value: '12345678900' } });
  await waitFor(() => expect(AdminService.getDocuments).toHaveBeenLastCalledWith({ page: 1, search: '12345678900', userId: 'client-1' }));
});
it('edita e salva o documento correto com motivo e versão', async () => {
  render(<AdminClientHub />);
  fireEvent.click(await screen.findByRole('button', { name: 'Abrir e editar' }));
  await screen.findByRole('dialog');
  const reviewSummary = screen.getByText(/Revisão antes da emissão ·/);
  expect(reviewSummary.closest('details')).not.toHaveAttribute('open');
  fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Contrato corrigido' } });
  fireEvent.change(screen.getByLabelText('Motivo da alteração'), { target: { value: 'Título solicitado pela cliente' } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar no cadastro do cliente' }));
  await waitFor(() => expect(AdminService.saveDocument).toHaveBeenCalledWith(row.id, { title: 'Contrato corrigido', data: expect.objectContaining(row.legal_data) }, row.updated_at, 'Título solicitado pela cliente'));
  await screen.findByText('Documento salvo no cadastro do cliente. A versão anterior foi registrada.');
  expect(screen.queryByRole('dialog')).toBeNull();
});
it('mantém as alterações na tela ao receber conflito', async () => {
  AdminService.saveDocument.mockRejectedValue(new Error('Outra alteração foi salva. Reabra o documento antes de continuar.'));
  render(<AdminClientHub />);
  fireEvent.click(await screen.findByRole('button', { name: 'Abrir e editar' }));
  await screen.findByRole('dialog');
  fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Meu ajuste' } });
  fireEvent.change(screen.getByLabelText('Motivo da alteração'), { target: { value: 'Correção' } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar no cadastro do cliente' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Outra alteração foi salva');
  expect(screen.getByLabelText('Título')).toHaveValue('Meu ajuste');
  expect(screen.getByRole('dialog')).toHaveAttribute('open');
});
it('bloqueia edição de documento assinado e mantém acesso ao histórico', async () => {
  AdminService.getDocuments.mockResolvedValue({ documents: [{ ...row, status: 'assinado' }], total: 1, page: 1, pageSize: 20 });
  AdminService.getDocument.mockResolvedValue({ ...row, status: 'assinado' });
  render(<AdminClientHub />);
  fireEvent.click(await screen.findByRole('button', { name: 'Ver histórico' }));
  await screen.findByRole('dialog');
  expect(screen.getByText(/Documento assinado: edição bloqueada/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Histórico' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.queryByLabelText('Título')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Salvar no cadastro do cliente' })).toBeNull();
  expect(AdminService.saveDocument).not.toHaveBeenCalled();
});
it('mantém a aba de histórico focada e recolhe ferramentas de edição', async () => {
  render(<AdminClientHub />);
  fireEvent.click(await screen.findByRole('button', { name: 'Abrir e editar' }));
  await screen.findByRole('dialog');
  fireEvent.click(screen.getByRole('button', { name: 'Histórico' }));
  await screen.findByText('Ainda não há alterações registradas.');
  expect(screen.getByText(/Cada alteração preserva a versão anterior/)).toBeInTheDocument();
  expect(screen.queryByText('Assistência de revisão e importação')).toBeNull();
  expect(screen.queryByText('Pendências e acompanhamento do documento')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Salvar no cadastro do cliente' })).toBeNull();
});
it('não apresenta falha de conexão como ausência de documentos', async () => {
  AdminService.getDocuments.mockRejectedValue(new Error('offline'));
  render(<AdminClientHub />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível consultar os documentos');
  expect(screen.queryByText(/Nenhum documento corresponde/)).toBeNull();
});
