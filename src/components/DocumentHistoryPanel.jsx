import React, { useEffect, useState } from 'react';
import { AdminService } from '../services/AdminService';
import { compareDocumentVersions, diffWordsPtBr } from '../domain/documents/history';
const date = value => new Date(value).toLocaleString('pt-BR');
const renderDiffSide = (segments, targetType) => segments
  .filter(seg => seg.type === 'equal' || seg.type === targetType)
  .map((seg, idx) => {
    if (seg.type === 'removed') return <del key={idx} className="history-diff-del">{seg.value}</del>;
    if (seg.type === 'added') return <ins key={idx} className="history-diff-add">{seg.value}</ins>;
    return <React.Fragment key={idx}>{seg.value}</React.Fragment>;
  });
export default function DocumentHistoryPanel({ document, dirty = false, onRestored, service = AdminService }) {
  const signed = document.status === 'assinado';
  const [versions, setVersions] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState('');
  const [reason, setReason] = useState('');
  const [restoring, setRestoring] = useState(false);
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError(''); setSelected(null);
    service.getDocumentVersions(document.id).then(result => { if (!cancelled) { setVersions(result); setHasMore(result.length === 20); } })
      .catch(err => { if (!cancelled) setError(err.message || 'Não foi possível carregar o histórico.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [document.id, document.updated_at, service]);
  const loadMore = async () => {
    setOpening(true); setError('');
    try { const result = await service.getDocumentVersions(document.id, versions.at(-1)?.id); setVersions(previous => [...previous, ...result]); setHasMore(result.length === 20); }
    catch (err) { setError(err.message || 'Não foi possível carregar mais versões.'); }
    finally { setOpening(false); }
  };
  const open = async version => {
    setOpening(true); setError(''); setSelected(null); setReason('');
    try { setSelected(await service.getDocumentVersion(document.id, version.id)); }
    catch (err) { setError(err.message || 'Não foi possível abrir a versão.'); }
    finally { setOpening(false); }
  };
  const restore = async () => {
    if (!selected || dirty || !window.confirm('Restaurar o conteúdo selecionado? A versão atual também será preservada no histórico.')) return;
    setRestoring(true); setError('');
    let serverRestored = false;
    try {
      const result = await service.restoreDocumentVersion(document.id, selected.id, document.updated_at, reason.trim());
      serverRestored = true;
      setRestored(true);
      await onRestored?.(result);
    }
    catch (err) {
      setError(serverRestored
        ? 'A versão foi restaurada no servidor, mas esta tela não conseguiu atualizar. Feche e reabra o documento antes de continuar.'
        : err.message || 'Não foi possível restaurar. Nenhuma alteração foi descartada.');
    }
    finally { setRestoring(false); }
  };
  const changes = selected ? compareDocumentVersions(selected.snapshot, document) : [];
  return <section className="document-tools" aria-label="Histórico de alterações">
    <h3>Histórico de alterações</h3><p>Versão atual: {document.revision || 'atual'}. Cada registro guarda como o documento estava antes da alteração indicada.</p>
    {loading ? <p role="status">Carregando histórico...</p> : !versions.length && !error ? <p>Ainda não há alterações registradas.</p> : versions.map(version => <article className="hub-version" key={version.id}>
      <strong>{version.revision ? `Versão ${version.revision} · ` : ''}{version.reason}</strong>
      <span>{date(version.created_at)} · {version.actor_name || 'Operador'}{version.actor_kind === 'owner' ? ' (titular)' : version.actor_kind === 'system' ? ' (sistema)' : ' (equipe)'}</span>
      <button disabled={opening || restoring} onClick={() => open(version)}>Comparar com a atual</button>
    </article>)}
    {hasMore && <button onClick={loadMore} disabled={opening || restoring}>Carregar versões anteriores</button>}
    {opening && <p role="status">Abrindo versão...</p>}
    {selected && <section aria-label="Comparação de versões" style={{ margin: '20px 0', padding: 16, border: '1px solid var(--border)', borderRadius: 12 }}>
      <h4>{selected.revision ? `Versão ${selected.revision}` : 'Versão selecionada'} comparada à versão atual</h4>
      <p>{changes.length} campo(s) diferente(s). Restaurar recupera os valores da coluna Versão anterior.</p>
      {changes.slice(0, 200).map(change => {
        const diff = change.before && change.after ? diffWordsPtBr(change.before, change.after) : null;
        return <div key={change.path} style={{ borderBottom: '1px solid var(--border)', padding: '12px 0' }}><strong>{change.label}</strong><div className="history-comparison"><div><small>Versão anterior</small><pre>{diff ? renderDiffSide(diff, 'removed') : (change.before || '(vazio)')}</pre></div><div><small>Versão atual</small><pre>{diff ? renderDiffSide(diff, 'added') : (change.after || '(vazio)')}</pre></div></div></div>;
      })}
      {changes.length > 200 && <p>Exibindo as primeiras 200 diferenças.</p>}
      {!changes.length && <p>O conteúdo é igual ao atual.</p>}
      {dirty && <p role="status">Salve ou descarte as alterações pendentes antes de restaurar.</p>}
      {signed && <p role="status">Documento assinado: a restauração está bloqueada para preservar o conteúdo assinado.</p>}
      {restored && <p role="status">A versão foi restaurada. Reabra o documento para conferir a revisão atualizada.</p>}
      {!signed && <><label className="hub-field">Motivo da restauração<textarea value={reason} onChange={e => setReason(e.target.value)} /></label>
      <button disabled={dirty || restoring || restored || !changes.length || reason.trim().length < 3} onClick={restore}>{restoring ? 'Restaurando...' : restored ? 'Versão restaurada' : 'Restaurar como nova versão'}</button></>}
    </section>}
    {error && <p role="alert" className="hub-error">{error}</p>}
    <style>{`.history-comparison{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:10px}.history-comparison>div{min-width:0}.history-comparison pre{font:inherit;white-space:pre-wrap;overflow-wrap:anywhere;background:var(--surface-2);padding:10px;border-radius:8px;font-size:13px}.history-diff-del{background:rgba(182,68,58,0.16);color:#9f2d24;text-decoration:line-through;border-radius:3px;padding:0 2px}.history-diff-add{background:rgba(47,108,80,0.16);color:#1f513b;text-decoration:none;border-radius:3px;padding:0 2px;font-weight:600}@media(max-width:640px){.history-comparison{grid-template-columns:1fr}}`}</style>
  </section>;
}
