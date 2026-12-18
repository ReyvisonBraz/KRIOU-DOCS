import DocumentWorkspaceStyles from "./DocumentWorkspaceStyles";
import React, { useEffect, useRef, useState } from 'react';
import DocumentAssistantPanel from './DocumentAssistantPanel';
import DocumentTasksPanel from './DocumentTasksPanel';
import DocumentReviewPanel from './DocumentReviewPanel';
import ReusableClientData from './ReusableClientData';
import { reviewDocument, documentFieldsFingerprint } from '../domain/documents/review';
import DocumentHistoryPanel from './DocumentHistoryPanel';
import { AdminService } from '../services/AdminService';
import { DocumentCanvas } from './DocumentCanvas';
import { TemplateService } from '../services/TemplateService';
import { getDocumentBody } from '../data/legalDocuments';
import { sanitizeFormData } from '../utils/sanitization';

const labelFor = (key) => key.replace(/_/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
const dateLabel = value => value ? new Date(value).toLocaleString('pt-BR') : '—';
const clientName = client => [client?.nome, client?.sobrenome].filter(Boolean).join(' ') || client?.email || 'Cliente';

function DataFields({ value, onChange, labels = {}, prefix = '' }) {
  return Object.entries(value || {}).filter(([key]) => !key.startsWith('_')).map(([key, item]) => {
    const path = prefix ? `${prefix} · ${labels[key] || labelFor(key)}` : labels[key] || labelFor(key);
    if (item && typeof item === 'object') {
      return <fieldset key={key} className="hub-fieldset"><legend>{path}</legend>
        <DataFields value={item} prefix="" labels={labels} onChange={next => onChange({ ...value, [key]: Array.isArray(item) ? Object.values(next) : next })} />
      </fieldset>;
    }
    return <label key={key} className="hub-field">{path}
      {typeof item === 'boolean' ? <input type="checkbox" checked={item} onChange={e => onChange({ ...value, [key]: e.target.checked })} /> :
        <textarea rows={String(item || '').length > 100 ? 3 : 1} value={item ?? ''} onChange={e => onChange({ ...value, [key]: typeof item === 'number' ? Number(e.target.value) : e.target.value })} />}
    </label>;
  });
}

function DocumentEditor({ document, onClose, onSaved }) {
  const dialog = useRef(null);
  const [title, setTitle] = useState(document.title || 'Documento');
  const [data, setData] = useState(document.type === 'resume' ? document.form_data || {} : document.legal_data || {});
  const signed = document.status === 'assinado';
  const [tab, setTab] = useState(signed ? 'history' : 'fields');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const dirty = title !== document.title || JSON.stringify(data) !== JSON.stringify(document.type === 'resume' ? document.form_data || {} : document.legal_data || {});
  useEffect(() => {
    dialog.current.showModal();
    const previous = window.document.body.style.overflow;
    window.document.body.style.overflow = 'hidden';
    return () => { window.document.body.style.overflow = previous; };
  }, []);
  useEffect(() => {
    const beforeUnload = event => { if (dirty) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [dirty]);
  const close = () => { if (!saving && (!dirty || window.confirm('Há alterações não salvas. Descartar e fechar?'))) onClose(); };
  const template = data._templateSnapshot || TemplateService.getTemplateById(document.document_type);
  const fields = [...(template?.commonSections || []), ...(template?.variantSections?.[document.variant_id] || [])].flatMap(section => section.fields || []);
  const labels = Object.fromEntries(fields.map(field => [field.key, field.label]));
  const blocks = data._customCanvasBlocks || getDocumentBody(document.document_type, document.variant_id, data, data._disabledFields || {}, template) || [];
  const reviewIssues = document.type !== "resume" ? reviewDocument({ data, template, variantId: document.variant_id, blocks, disabledFields: data._disabledFields || {} }) : [];
  const save = async () => {
    if (signed) { setError('Documento assinado está protegido contra edição. Crie um novo documento para registrar uma correção.'); return; }
    setSaving(true); setError('');
    try {
      const saved = await AdminService.saveDocument(document.id, { title: title.trim(), data: sanitizeFormData(document.type === "resume" ? data : {...data, _templateSnapshot: data._templateSnapshot || template}) }, document.updated_at, reason.trim());
      onSaved(saved);
    } catch (err) { setError(err.message || 'Não foi possível salvar. Suas alterações continuam nesta tela.'); }
    finally { setSaving(false); }
  };
  return <dialog ref={dialog} aria-label="Editar documento do cliente" className="hub-dialog" onCancel={e => { e.preventDefault(); close(); }}>
    <header className="hub-editor-header"><div><small>{document.code || 'Sem código'} · {document.type === 'resume' ? 'Currículo' : document.document_type_name || 'Documento'}</small><h2>Editar documento</h2>{document.owner_name && <p>Cliente: {document.owner_name}</p>}<p>Salvo em {dateLabel(document.updated_at)} · Cadastro original preservado</p></div><button onClick={close} disabled={saving}>Fechar</button></header>
    <div className="hub-editor-content">
      <div className="hub-notice">{signed ? 'Documento assinado: edição bloqueada para preservar o conteúdo assinado. Para corrigir informações, crie um novo documento. O histórico permanece disponível para consulta.' : tab === 'history' ? 'Cada alteração preserva a versão anterior. Compare o conteúdo e restaure uma versão como nova revisão.' : 'As edições são salvas no documento deste cliente. A versão anterior fica registrada no histórico.'}</div>
      {!signed && <label className="hub-field">Título<input value={title} onChange={e => setTitle(e.target.value)} /></label>}
      <nav className="hub-tabs" aria-label="Edição do documento">
        {!signed && <button aria-pressed={tab === 'fields'} onClick={() => setTab('fields')}>Dados e campos</button>}
        {!signed && document.type !== 'resume' && <button aria-pressed={tab === 'canvas'} onClick={() => setTab('canvas')}>Texto do documento</button>}
        <button aria-pressed={tab === 'history'} onClick={() => setTab('history')}>Histórico</button>
      </nav>
      {!signed && tab === 'fields' && document.type !== 'resume' && <DocumentReviewPanel issues={reviewIssues} collapsed />}
      {!signed && tab === 'fields' && <>{document.type !== 'resume' && <ReusableClientData ownerId={document.user_id} data={data} onChange={setData} template={template} />}<div className="hub-field-grid"><DataFields value={data} labels={labels} onChange={setData} /></div>
        {data._customCanvasBlocks && <p className="hub-notice">Este documento tem texto personalizado. Confira a aba Texto do documento após alterar os campos: o texto livre mantém suas edições anteriores.</p>}</>}
      {!signed && tab === 'canvas' && <DocumentCanvas blocks={blocks} onChangeBlocks={next => setData(previous => ({ ...previous, _customCanvasBlocks: next, _canvasFieldsFingerprint: documentFieldsFingerprint(previous) }))} legislation={data._customLegislation || template?.legislation || ''} onChangeLegislation={next => setData(previous => ({ ...previous, _customLegislation: next }))} />}
      {tab === 'history' && <DocumentHistoryPanel document={document} dirty={dirty} onRestored={onSaved} />}
      {!signed && tab === 'fields' && <><DocumentAssistantPanel documentId={document.id} data={data} onChange={setData} />
      <DocumentTasksPanel ownerId={document.user_id} documentId={document.id} /></>}
      {!signed && (tab === 'fields' || dirty) && <label className="hub-field">Motivo da alteração<textarea value={reason} onChange={e => setReason(e.target.value)} placeholder="Ex.: correção do endereço solicitada pelo cliente" /></label>}
      {error && <p role="alert" className="hub-error">{error}</p>}
      {!signed && (tab !== 'history' || dirty) && <footer className="hub-save"><span>{dirty ? 'Alterações ainda não salvas' : 'Nenhuma alteração pendente'}</span><button className="hub-primary" disabled={saving || !dirty || !title.trim() || reason.trim().length < 3} onClick={save}>{saving ? 'Salvando...' : 'Salvar no cadastro do cliente'}</button></footer>}
    </div>
  </dialog>;
}

export default function AdminClientHub() {
  const [clientQuery, setClientQuery] = useState('');
  const [clientsPage, setClientsPage] = useState(1);
  const [clients, setClients] = useState({ users: [], total: 0 });
  const [clientsLoading, setClientsLoading] = useState(true);
  const [clientsError, setClientsError] = useState('');
  const [selectedClient, setSelectedClient] = useState(null);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ documents: [], total: 0, pageSize: 20 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [editing, setEditing] = useState(null);
  const [opening, setOpening] = useState(null);
  const [notice, setNotice] = useState('');
  const openSequence = useRef(0);
  useEffect(() => {
    let cancelled = false;
    setClientsLoading(true); setClientsError(''); setClients({ users: [], total: 0 });
    const timer = setTimeout(() => AdminService.getUsers({ page: clientsPage, pageSize: 20, search: clientQuery })
      .then(data => { if (!cancelled) setClients(data); })
      .catch(() => { if (!cancelled) setClientsError('Não foi possível carregar os clientes.'); })
      .finally(() => { if (!cancelled) setClientsLoading(false); }), 250);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [clientQuery, clientsPage, refresh]);
  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError(''); setResult({ documents: [], total: 0, pageSize: 20 });
    const timer = setTimeout(() => AdminService.getDocuments({ page, search: query, userId: selectedClient?.id || null })
      .then(data => { if (!cancelled) setResult(data); })
      .catch(() => { if (!cancelled) setError('Não foi possível consultar os documentos. Verifique a conexão e a atualização do servidor.'); })
      .finally(() => { if (!cancelled) setLoading(false); }), 250);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [page, query, selectedClient, refresh]);
  useEffect(() => () => { openSequence.current += 1; }, []);
  const open = async doc => {
    const sequence = ++openSequence.current;
    setOpening(doc.id); setNotice('');
    try { const full = await AdminService.getDocument(doc.id); if (sequence === openSequence.current) setEditing({ ...full, owner_name: doc.owner_name }); }
    catch (err) { if (sequence === openSequence.current) setNotice(err.message || 'Não foi possível abrir o documento.'); }
    finally { if (sequence === openSequence.current) setOpening(null); }
  };
  return <section className="client-hub">
    <DocumentWorkspaceStyles />
    <style>{`
      .client-hub { --hub-radius:14px; } .client-hub button,.hub-dialog button {border:1px solid var(--border);background:var(--surface-2);color:var(--text);padding:9px 13px;border-radius:9px;cursor:pointer;font:inherit;font-size:13px}
      .client-hub button:disabled,.hub-dialog button:disabled {opacity:.5;cursor:default}
      .hub-heading {display:flex;gap:16px;justify-content:space-between;align-items:center;margin-bottom:20px}.hub-heading h2{margin:0 0 7px;font-size:24px}.hub-heading p{margin:0;color:var(--text-muted);font-size:13px}
      .hub-layout{display:grid;grid-template-columns:260px minmax(0,1fr);gap:20px}.hub-panel{padding:18px;background:var(--surface);border:1px solid var(--border);border-radius:var(--hub-radius)}.hub-panel h3{margin:0 0 14px}.hub-panel input,.hub-field input,.hub-field textarea,.hub-field select{box-sizing:border-box;width:100%;border:1px solid var(--border);background:var(--surface-2);color:var(--text);padding:11px 12px;border-radius:8px;font:inherit;font-size:13px}.hub-panel input{margin-bottom:14px}.hub-client{display:grid!important;width:100%;text-align:left;gap:5px;margin:7px 0}.hub-client small{color:var(--text-muted);overflow-wrap:anywhere}.hub-client[aria-pressed=true]{border-color:var(--teal);background:rgba(20,184,166,.1)}
      .hub-document{padding:16px 0;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;gap:15px}.hub-document h4{margin:5px 0;font-size:15px}.hub-document p{margin:4px 0;color:var(--text-muted);font-size:12px}.hub-document code{color:var(--teal);font-size:12px}.hub-pagination{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:16px;font-size:12px}.hub-notice{padding:12px 14px;border:1px solid var(--border);border-radius:9px;font-size:13px;color:var(--text-dim);margin-bottom:18px}.hub-error{color:var(--coral);padding:12px;border:1px solid var(--coral);border-radius:8px}
      .hub-dialog{position:fixed;inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;border:0;padding:0;background:var(--navy,#111827);color:var(--text,#fff)}.hub-editor-header{position:sticky;top:0;z-index:5;display:flex;align-items:center;justify-content:space-between;gap:16px;background:var(--surface);border-bottom:1px solid var(--border);padding:16px 24px}.hub-editor-header h2{margin:5px 0}.hub-editor-header p,.hub-editor-header small{margin:0;font-size:12px;color:var(--text-muted)}.hub-editor-content{max-width:1050px;margin:0 auto;padding:24px 18px 80px}.hub-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:22px 0}.hub-tabs [aria-pressed=true]{border-color:var(--teal);color:var(--teal)}.hub-field-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.hub-field{display:grid;gap:7px;margin-bottom:14px;font-size:12px;font-weight:600}.hub-field textarea{resize:vertical;min-height:42px}.hub-fieldset{min-width:0;border:1px solid var(--border);border-radius:10px;padding:16px}.hub-fieldset legend{font-size:12px}.hub-save{position:sticky;bottom:0;display:flex;justify-content:space-between;align-items:center;gap:15px;padding:16px;background:var(--surface);border:1px solid var(--border);border-radius:12px;font-size:12px}.hub-primary{background:var(--teal)!important;color:#0c2420!important;font-weight:700!important}.hub-version{display:grid;gap:6px;padding:14px;border-bottom:1px solid var(--border);font-size:13px}.hub-version span{font-size:12px;color:var(--text-muted)}
      @media(max-width:800px){.hub-layout{grid-template-columns:1fr}.hub-field-grid{grid-template-columns:1fr}.hub-document,.hub-save{align-items:flex-start;flex-direction:column}.hub-editor-header{padding:14px}.hub-heading{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:start}.hub-heading h2{font-size:18px;line-height:1.25}.hub-heading p{font-size:12px;line-height:1.45}.hub-heading>button{align-self:start;padding:8px 10px}}
    `}</style>
    <header className="hub-heading"><div><h2>Central de Clientes e Documentos</h2><p>Encontre, confira e edite os documentos no cadastro correto.</p></div><button onClick={() => setRefresh(value => value + 1)}>Atualizar</button></header>
    <div className="hub-layout">
      <aside className="hub-panel"><h3>Clientes</h3><input type="search" aria-label="Buscar cliente por nome" placeholder="Buscar cliente por nome" value={clientQuery} onChange={e => { setClientQuery(e.target.value); setClientsPage(1); }} />
        <button className="hub-client" aria-pressed={!selectedClient} onClick={() => { setSelectedClient(null); setPage(1); }}>Todos os clientes</button>
        {clientsLoading ? <p role="status">Carregando clientes...</p> : clientsError ? <p role="alert">{clientsError}</p> : clients.users.length ? clients.users.map(client => <button className="hub-client" aria-pressed={selectedClient?.id === client.id} key={client.id} onClick={() => { setSelectedClient(client); setPage(1); setNotice(''); }}><strong>{clientName(client)}</strong><small>{client.email || 'Sem e-mail cadastrado'}</small></button>) : <p>Nenhum cliente encontrado.</p>}
        <div className="hub-pagination"><button aria-label="Clientes anteriores" disabled={clientsLoading || clientsPage === 1} onClick={() => setClientsPage(p => p - 1)}>←</button><span>{clientsPage} / {Math.max(1, Math.ceil(clients.total / 20))}</span><button aria-label="Próximos clientes" disabled={clientsLoading || clientsPage * 20 >= clients.total} onClick={() => setClientsPage(p => p + 1)}>→</button></div>
      </aside>
      <section className="hub-panel" aria-label="Documentos do cliente"><h3>{selectedClient ? clientName(selectedClient) : 'Todos os documentos'}</h3>
        {selectedClient && <p>{selectedClient.email}</p>}
        <input type="search" aria-label="Buscar documentos por código ou dados" placeholder="Código, nome ou CPF" value={query} onChange={e => { setQuery(e.target.value); setPage(1); }} />
        {notice && <p role="status" className="hub-notice">{notice}</p>}
        {loading ? <p role="status">Buscando documentos...</p> : error ? <p role="alert" className="hub-error">{error}</p> : <>
          <small>{result.total} documento(s) encontrado(s)</small>
          {result.documents.length ? result.documents.map(doc => <article className="hub-document" key={doc.id}><div><code>{doc.code || 'Sem código'}</code><h4>{doc.title || 'Documento'}</h4>{!selectedClient && <p>Cliente: {doc.owner_name || 'Cliente'}</p>}<p>{doc.document_type_name || (doc.type === 'resume' ? 'Currículo' : 'Documento jurídico')} · {doc.status === 'assinado' ? 'Assinado · edição protegida' : doc.status === 'finalizado' ? 'Finalizado' : doc.status === 'aguardando_pagamento' ? 'Aguardando pagamento' : 'Rascunho'}</p><p>Atualizado em {dateLabel(doc.updated_at || doc.created_at)}</p></div><button className="hub-primary" disabled={opening !== null} onClick={() => open(doc)}>{opening === doc.id ? 'Abrindo...' : doc.status === 'assinado' ? 'Ver histórico' : 'Abrir e editar'}</button></article>) : <p>Nenhum documento corresponde à busca. Tente outro termo ou selecione Todos os clientes.</p>}
          <div className="hub-pagination"><button disabled={page === 1} onClick={() => setPage(p => p - 1)}>Anterior</button><span>Página {page} de {Math.max(1, Math.ceil(result.total / result.pageSize))}</span><button disabled={page * result.pageSize >= result.total} onClick={() => setPage(p => p + 1)}>Próxima</button></div>
        </>}
      </section>
    </div>
    {editing && <DocumentEditor key={editing.id} document={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); setNotice('Documento salvo no cadastro do cliente. A versão anterior foi registrada.'); setRefresh(value => value + 1); }} />}
  </section>;
}
