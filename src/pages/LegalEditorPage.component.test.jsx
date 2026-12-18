// @vitest-environment jsdom
import React from 'react';
import { render } from '@testing-library/react';
import { it, vi } from 'vitest';
import LegalEditorPage from './LegalEditorPage';
import { useApp } from '../context/AppContext';
import { ThemeProvider } from '../components/Theme';

vi.mock('../context/AppContext', () => ({
  useApp: vi.fn(),
}));

it('renders LegalEditorPage without throwing', () => {
  useApp.mockReturnValue({
    navigate: vi.fn(),
    legalStep: 0,
    setLegalStep: vi.fn(),
    legalFormData: {},
    setLegalFormData: vi.fn(),
    documentType: { id: 'compra-venda', name: 'Compra e Venda' },
    selectedVariant: 'imovel',
    setSelectedVariant: vi.fn(),
    disabledFields: {},
    setDisabledFields: vi.fn(),
    saveStatus: 'saved',
    lastSaved: '10:00',
    triggerLegalSave: vi.fn(),
    userDocuments: [],
    setUserDocuments: vi.fn(),
    userId: 'user-1',
    saveDocument: vi.fn(),
    updateDocument: vi.fn(),
    editingDocId: null,
  });

  render(
    <ThemeProvider>
      <LegalEditorPage />
    </ThemeProvider>
  );
});
