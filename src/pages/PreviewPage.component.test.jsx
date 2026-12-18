// @vitest-environment jsdom
import React from 'react';
import { render,screen,fireEvent,waitFor,cleanup } from '@testing-library/react';
import { afterEach,beforeEach,expect,it,vi } from 'vitest';
import PreviewPage from './PreviewPage';
import { useApp } from '../context/AppContext';
import { usePDF } from '../hooks/usePDF';
import { DocumentAccessService } from '../services/DocumentAccessService';
vi.mock('../context/AppContext',()=>({useApp:vi.fn()}));
vi.mock('../hooks/usePDF',()=>({usePDF:vi.fn()}));
vi.mock('../services/DocumentAccessService',()=>({DocumentAccessService:{authorizeDownload:vi.fn()}}));
vi.mock('../components/DocumentHistoryPanel',()=>({default:()=>null}));
vi.mock('../components/DocumentTasksPanel',()=>({default:()=>null}));
vi.mock('../components/DocumentAssistantPanel',()=>({default:()=>null}));
vi.mock('../components/ReusableClientData',()=>({default:()=>null}));
vi.mock('../components/UI',()=>({Button:({children,...props})=><button {...Object.fromEntries(Object.entries(props).filter(([key])=>!['variant','size','icon'].includes(key)))}>{children}</button>,AppNavbar:({leftAction,rightAction})=><nav>{leftAction}{rightAction}</nav>,Card:({children})=><div>{children}</div>}));
let app,generatePDF;
beforeEach(()=>{
 vi.clearAllMocks();generatePDF=vi.fn().mockResolvedValue(undefined);usePDF.mockReturnValue({generatePDF});
 const formData={nome:'Ana',experiencias:[],formacoes:[],habilidades:[],idiomas:[]};
 app={navigate:vi.fn(),goBack:vi.fn(),formData,documentType:null,selectedVariant:null,legalFormData:{},setLegalFormData:vi.fn(),disabledFields:{},selectedTemplate:{id:'classic'},saveDocument:vi.fn().mockImplementation(async payload=>({id:'saved-1',code:'KRD-CV-000000007',revision:1,formData:payload,template:{id:'classic'}})),updateDocument:vi.fn(),editingDocId:null,setEditingDocId:vi.fn(),userDocuments:[],setUserDocuments:vi.fn(),setFormData:vi.fn(),userId:'user-1'};
 useApp.mockImplementation(()=>app);DocumentAccessService.authorizeDownload.mockResolvedValue({authorized:true});
});
afterEach(cleanup);
it('salva sem emitir e baixa depois usando o código retornado pelo servidor',async()=>{
 render(<PreviewPage/>);
 expect(screen.getAllByText('Baixar PDF salvo')[0].closest('button')).toBeDisabled();
 fireEvent.click(screen.getByText('Salvar alterações'));
 await waitFor(()=>expect(screen.getAllByText('Baixar PDF salvo')[0].closest('button')).not.toBeDisabled());
 expect(generatePDF).not.toHaveBeenCalled();
 fireEvent.click(screen.getAllByText('Baixar PDF salvo')[0]);
 await waitFor(()=>expect(generatePDF).toHaveBeenCalledWith(expect.objectContaining({documentCode:'KRD-CV-000000007',revision:1,formData:expect.objectContaining({nome:'Ana'})})));
 expect(app.saveDocument).toHaveBeenCalledTimes(1);
});
it('não ignora recusa de autorização de download',async()=>{
 DocumentAccessService.authorizeDownload.mockRejectedValue(new Error('Não autorizado'));
 render(<PreviewPage/>);fireEvent.click(screen.getByText('Salvar alterações'));
 await waitFor(()=>expect(screen.getAllByText('Baixar PDF salvo')[0].closest('button')).not.toBeDisabled());
 fireEvent.click(screen.getAllByText('Baixar PDF salvo')[0]);
 await waitFor(()=>expect(app.navigate).toHaveBeenCalledWith('checkout'));
 expect(generatePDF).not.toHaveBeenCalled();
});
