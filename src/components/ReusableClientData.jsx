import React, { useEffect, useState } from 'react';
import { ClientRecordService } from '../services/ClientRecordService';
import { lookupCnpj } from '../services/BrazilLookupService';
const personFields = ['nome','cpf','rg','nacionalidade','estado_civil','profissao','endereco','cidade','telefone','email'];
const propertyFields = ['tipo_imovel','endereco_imovel','cidade_imovel','matricula','cartorio','area_total','descricao_imovel_texto'];
const companyFields = ['razao_social','cnpj','endereco','cidade','telefone','email','representante_nome','representante_cpf'];
const label = key => key.replace(/_/g,' ').replace(/^./, c=>c.toUpperCase());
export default function ReusableClientData({ ownerId, data, onChange, template }) {
  const [kind,setKind]=useState('person'),[records,setRecords]=useState([]),[selected,setSelected]=useState(null),[values,setValues]=useState({}),[name,setName]=useState(''),[query,setQuery]=useState(''),[error,setError]=useState(''),[statusNotice,setStatusNotice]=useState(''),[loading,setLoading]=useState(false),[saving,setSaving]=useState(false),[lookingUpCnpj,setLookingUpCnpj]=useState(false),[refresh,setRefresh]=useState(0),[target,setTarget]=useState('');
  const personPrefixes=[...new Set((template?.commonSections || []).flatMap(section=>section.fields || []).map(field=>field.key.match(/^(.+)_nome$/)?.[1]).filter(Boolean))];
  const allFieldKeys=new Set((template?.commonSections || []).flatMap(section=>section.fields || []).map(field=>field.key));
  const activeTarget=personPrefixes.includes(target)?target:personPrefixes[0] || 'vendedor_0';
  const fields=kind==='property'?propertyFields:kind==='company'?companyFields:personFields;
  useEffect(()=>{let cancelled=false;setLoading(true);setError('');setStatusNotice('');setSelected(null);setValues({});setName('');
    ClientRecordService.list(ownerId,kind).then(list=>{if(!cancelled)setRecords(list);}).catch(()=>{if(!cancelled)setError('Não foi possível carregar os cadastros.');}).finally(()=>{if(!cancelled)setLoading(false);});
    return()=>{cancelled=true;};
  },[ownerId,kind,refresh]);
  const fromDocument=()=>{setSelected(null);const next={};if(kind==='company'){next.razao_social=data[`${activeTarget}_nome`]||data.nome_recebedor||data.nome_pagador||'';next.cnpj=data[`${activeTarget}_cpf`]||data[`${activeTarget}_cnpj`]||data.cpf_recebedor||data.cpf_pagador||'';next.endereco=data[`${activeTarget}_endereco`]||'';next.cidade=data[`${activeTarget}_cidade`]||'';next.telefone=data[`${activeTarget}_telefone`]||'';next.email=data[`${activeTarget}_email`]||'';}else{for(const field of fields)next[field]=data[kind==='property'?field:`${activeTarget}_${field}`] || '';}setValues(next);setName(next.nome || next.razao_social || next.endereco_imovel || '');};
  const handleLookupCnpj=async()=>{setError('');setStatusNotice('');setLookingUpCnpj(true);try{const found=await lookupCnpj(values.cnpj);if(!found){setError('CNPJ não encontrado na BrasilAPI. Confira os 14 dígitos.');return;}setValues(prev=>({...prev,razao_social:found.razaoSocial||prev.razao_social,cnpj:found.cnpj||prev.cnpj,endereco:found.enderecoBase||prev.endereco,cidade:found.cidadeUf||prev.cidade,telefone:found.telefone||prev.telefone,email:found.email||prev.email}));if(!name.trim()&&found.razaoSocial)setName(found.razaoSocial);setStatusNotice(found.ativa?`Empresa ativa encontrada: ${found.razaoSocial}`:`Atenção: situação cadastral "${found.situacaoCadastral}" na Receita Federal.`);}finally{setLookingUpCnpj(false);}};
  const save=async()=>{setSaving(true);setError('');try{await ClientRecordService.save({id:selected?.id,ownerId,kind,name,data:values,updatedAt:selected?.updated_at});setRefresh(value=>value+1);}catch(err){setError(err.message);}finally{setSaving(false);}};
  const apply=()=>{
    if(!window.confirm('Aplicar estes dados aos campos selecionados? Confira as mudanças antes de salvar o documento.'))return;
    const next={...data};
    if(kind==='company'){
      if(values.razao_social){if(allFieldKeys.has(`${activeTarget}_nome`)||personPrefixes.includes(activeTarget))next[`${activeTarget}_nome`]=values.razao_social;}
      if(values.cnpj){
        if(allFieldKeys.has(`${activeTarget}_cnpj`))next[`${activeTarget}_cnpj`]=values.cnpj;
        else if(allFieldKeys.has(`cpf_${activeTarget.replace(/^nome_/,'')}`))next[`cpf_${activeTarget.replace(/^nome_/,'')}`]=values.cnpj;
        else next[`${activeTarget}_cpf`]=values.cnpj;
      }
      if(values.endereco)next[`${activeTarget}_endereco`]=values.endereco;
      if(values.cidade)next[`${activeTarget}_cidade`]=values.cidade;
      if(values.telefone)next[`${activeTarget}_telefone`]=values.telefone;
      if(values.email)next[`${activeTarget}_email`]=values.email;
    } else {
      for(const field of fields)if(values[field]!=null && values[field]!=='')next[kind==='property'?field:`${activeTarget}_${field}`]=values[field];
    }
    onChange(next);
  };
  const normalized=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
  return <details className="document-tools" style={{border:'1px solid var(--border)',borderRadius:12,padding:16,margin:'16px 0'}}><summary>Reaproveitar cadastros de pessoas, empresas e imóveis</summary><p>Estes cadastros pertencem ao cliente do documento. Aplicar copia os dados; documentos antigos continuam preservados.</p>
    <div className="hub-tabs">{[['person','Pessoas'],['company','Empresas'],['property','Imóveis']].map(([value,title])=><button key={value} onClick={()=>setKind(value)} aria-pressed={kind===value}>{title}</button>)}</div>
    {kind!=='property' && <label className="hub-field">Parte do documento<select value={activeTarget} onChange={e=>setTarget(e.target.value)}>{personPrefixes.map(prefix=><option value={prefix} key={prefix}>{label(prefix)}</option>)}</select></label>}
    <label className="hub-field">Pesquisar cadastro<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nome, CPF, CNPJ ou endereço" /></label>
    {loading?<p role="status">Carregando cadastros...</p>:<div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{records.filter(record=>normalized(JSON.stringify(record.data)+record.name).includes(normalized(query))).map(record=><button key={record.id} onClick={()=>{setSelected(record);setValues(record.data);setName(record.name);}}>{record.name}</button>)}{records.length===100 && <small>Exibindo os primeiros 100 cadastros desta categoria.</small>}</div>}
    <div className="hub-tabs"><button onClick={()=>{setSelected(null);setValues({});setName('');setStatusNotice('');}}>Novo cadastro</button><button onClick={fromDocument}>Copiar dos campos atuais</button>{kind==='company' && <button type="button" disabled={lookingUpCnpj || String(values.cnpj||'').replace(/\D/g,'').length!==14} onClick={handleLookupCnpj}>{lookingUpCnpj?'Consultando CNPJ...':'Consultar CNPJ'}</button>}</div>
    <label className="hub-field">Nome do cadastro<input value={name} onChange={e=>setName(e.target.value)} /></label>
    <div className="hub-field-grid">{fields.map(field=><label key={field} className="hub-field">{label(field)}<input value={values[field] || ''} onChange={e=>setValues(previous=>({...previous,[field]:e.target.value}))}/></label>)}</div>
    {statusNotice&&<p role="status" style={{fontSize:12,fontWeight:700,color:'var(--teal)'}}>{statusNotice}</p>}
    {error&&<p role="alert" className="hub-error">{error}</p>}
    <div className="hub-tabs"><button disabled={saving || !name.trim()} onClick={save}>{saving?'Salvando...':selected?'Atualizar cadastro reutilizável':'Salvar novo cadastro'}</button><button disabled={!Object.values(values).some(Boolean)} onClick={apply}>Aplicar nos campos do documento</button></div>
  </details>;
}
