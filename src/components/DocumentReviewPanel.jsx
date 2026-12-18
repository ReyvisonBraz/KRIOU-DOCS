import React from 'react';
export default function DocumentReviewPanel({ issues = [], collapsed = false, onFixField = null }) {
  const errors = issues.filter(issue => issue.severity === 'error');
  const panel = <section aria-label="Revisão automática" style={{border: '1px solid var(--border)',borderRadius:12,padding:16,margin:'16px 0',background:'var(--surface)',color:'var(--text)'}}>
    <strong>Revisão antes da emissão</strong>
    <p style={{fontSize:13}}>{errors.length ? `${errors.length} pendência(s) impedem a emissão do PDF. Você pode salvar e continuar depois.` : issues.length ? 'Confira os avisos abaixo antes de emitir.' : 'Nenhuma pendência encontrada nas verificações automáticas.'}</p>
    {issues.length > 0 && <ul style={{paddingLeft:20,fontSize:13}}>{issues.map((issue,index)=><li key={`${issue.code}-${issue.field}-${index}`} style={{marginBottom:8,color:issue.severity==='error'?'var(--coral)':'var(--text-dim)',display:'flex',alignItems:'center',justifyContent:'space-between',gap:10,flexWrap:'wrap'}}><span>{issue.message}</span>{onFixField && issue.field && <button type="button" onClick={()=>onFixField(issue.field)} style={{padding:'4px 10px',borderRadius:8,border:'1px solid var(--border)',background:'var(--surface-2)',color:'var(--teal)',fontSize:12,fontWeight:700,cursor:'pointer',flexShrink:0}}>Corrigir</button>}</li>)}</ul>}
    <small>As verificações conferem preenchimento e consistência. Revise o conteúdo e as condições específicas do documento.</small>
  </section>;
  if (!collapsed) return panel;
  const summary = errors.length ? `${errors.length} pendência(s)` : issues.length ? `${issues.length} aviso(s)` : 'sem pendências';
  return <details className="document-tools" style={{border:'1px solid var(--border)',borderRadius:12,padding:16,margin:'16px 0'}}>
    <summary>Revisão antes da emissão · {summary}</summary>
    {panel}
  </details>;
}
