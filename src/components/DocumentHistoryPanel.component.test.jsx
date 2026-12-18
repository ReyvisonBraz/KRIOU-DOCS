// @vitest-environment jsdom
import React from 'react';
import { fireEvent,render,screen,waitFor,cleanup } from '@testing-library/react';
import { beforeEach,afterEach,expect,it,vi } from 'vitest';
import DocumentHistoryPanel from './DocumentHistoryPanel';
const document={id:'doc-1',title:'Atual',revision:3,updated_at:'2026-10-27T10:00:00Z',legal_data:{endereco:'Novo endereço'}};
let service;
beforeEach(()=>{service={getDocumentVersions:vi.fn().mockResolvedValue([{id:'5',revision:1,reason:'Correção',actor_name:'Ana',actor_kind:'admin',created_at:'2026-10-26T10:00:00Z'}]),getDocumentVersion:vi.fn().mockResolvedValue({id:'5',revision:1,snapshot:{title:'Anterior',legal_data:{endereco:'Rua antiga'}}}),restoreDocumentVersion:vi.fn().mockResolvedValue({...document,revision:4})};vi.spyOn(window,'confirm').mockReturnValue(true);});
afterEach(()=>{cleanup();vi.restoreAllMocks();});
it('compara e restaura em uma nova revisão com motivo e controle de concorrência',async()=>{
 const onRestored=vi.fn();render(<DocumentHistoryPanel document={document} service={service} onRestored={onRestored}/>);
 fireEvent.click(await screen.findByText('Comparar com a atual'));
 expect(await screen.findByText('Rua antiga')).toBeInTheDocument();
 fireEvent.change(screen.getByLabelText('Motivo da restauração'),{target:{value:'Recuperar endereço anterior'}});
 fireEvent.click(screen.getByText('Restaurar como nova versão'));
 await waitFor(()=>expect(service.restoreDocumentVersion).toHaveBeenCalledWith('doc-1','5',document.updated_at,'Recuperar endereço anterior'));
 expect(onRestored).toHaveBeenCalledWith(expect.objectContaining({revision:4}));
});
it('não descarta alterações não salvas ao tentar restaurar',async()=>{
 render(<DocumentHistoryPanel document={document} service={service} dirty onRestored={vi.fn()}/>);
 fireEvent.click(await screen.findByText('Comparar com a atual'));
 await screen.findByLabelText('Motivo da restauração');
 fireEvent.change(screen.getByLabelText('Motivo da restauração'),{target:{value:'Restaurar'}});
 expect(screen.getByText('Restaurar como nova versão')).toBeDisabled();
 expect(service.restoreDocumentVersion).not.toHaveBeenCalled();
});
it('conserva a comparação se o servidor detectar outra edição',async()=>{
 service.restoreDocumentVersion.mockRejectedValue(new Error('O documento mudou. Reabra antes de restaurar.'));
 render(<DocumentHistoryPanel document={document} service={service} onRestored={vi.fn()}/>);
 fireEvent.click(await screen.findByText('Comparar com a atual'));await screen.findByLabelText('Motivo da restauração');
 fireEvent.change(screen.getByLabelText('Motivo da restauração'),{target:{value:'Retornar'}});fireEvent.click(screen.getByText('Restaurar como nova versão'));
 expect(await screen.findByRole('alert')).toHaveTextContent('O documento mudou');expect(screen.getByText('Rua antiga')).toBeInTheDocument();
});
it('aguarda a atualização da tela e evita repetir uma restauração já concluída',async()=>{
 const onRestored=vi.fn().mockRejectedValue(new Error('Falha ao recarregar'));
 render(<DocumentHistoryPanel document={document} service={service} onRestored={onRestored}/>);
 fireEvent.click(await screen.findByText('Comparar com a atual'));
 await screen.findByText('Rua antiga');
 fireEvent.change(screen.getByLabelText('Motivo da restauração'),{target:{value:'Recuperar versão anterior'}});
 fireEvent.click(screen.getByText('Restaurar como nova versão'));
 expect(await screen.findByRole('alert')).toHaveTextContent('A versão foi restaurada no servidor');
 expect(screen.getByText('Versão restaurada')).toBeDisabled();
 expect(service.restoreDocumentVersion).toHaveBeenCalledTimes(1);
});
it('permite comparar o histórico de documento assinado, mas bloqueia a restauração',async()=>{
 render(<DocumentHistoryPanel document={{...document,status:'assinado'}} service={service} onRestored={vi.fn()}/>);
 fireEvent.click(await screen.findByText('Comparar com a atual'));
 expect(await screen.findByText(/a restauração está bloqueada/)).toBeInTheDocument();
 expect(screen.getByText('Rua antiga')).toBeInTheDocument();
 expect(screen.queryByLabelText('Motivo da restauração')).toBeNull();
 expect(screen.queryByText('Restaurar como nova versão')).toBeNull();
 expect(service.restoreDocumentVersion).not.toHaveBeenCalled();
});
