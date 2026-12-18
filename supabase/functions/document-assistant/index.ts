import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { authenticate,createAdminClient } from '../_shared/auth.ts';
import { handlePreflight,json } from '../_shared/http.ts';
import { AssistantError,prepareAssistantInput,requestDocumentSuggestions } from '../_shared/documentAssistant.ts';
serve(async req=>{
 const preflight=handlePreflight(req);if(preflight)return preflight;
 if(req.method!=='POST')return json({error:'Método não permitido'},405);
 try{
  const db=createAdminClient(),user=await authenticate(req,db);if(!user)return json({error:'Não autorizado'},401);
  const body=await req.json().catch(()=>({}));if(body.consent!==true)return json({error:'Confirme o envio dos dados para análise pela OpenAI.'},400);
  const {data:document,error}=await db.from('documents').select('id,user_id,type,form_data,legal_data,variant_id').eq('id',body.documentId).is('deleted_at',null).maybeSingle();
  if(error||!document)return json({error:'Documento não encontrado'},404);
  if(document.user_id!==user.id){const {data:profile}=await db.from('profiles').select('role').eq('id',user.id).single();if(profile?.role!=='admin')return json({error:'Documento não encontrado'},404);}
  const key=Deno.env.get('OPENAI_API_KEY'),model=Deno.env.get('OPENAI_REVIEW_MODEL');
  if(!key||!model)return json({error:'A assistência de IA ainda não foi configurada pelo administrador.'},503);
  const input=prepareAssistantInput(document,body);
  const {data:requestId,error:usageError}=await db.rpc('kriou_reserve_ai_review',{p_actor_id:user.id,p_document_id:document.id,p_mode:input.mode});
  if(usageError)return json({error:'Limite de análises atingido ou serviço indisponível. Tente mais tarde.'},429);
  return json({...await requestDocumentSuggestions(input,{key,model}),requestId});
 }catch(error){if(error instanceof AssistantError)return json({error:error.message},error.status);return json({error:'Não foi possível concluir a análise.'},500);}
});
