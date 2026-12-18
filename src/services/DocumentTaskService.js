import { supabase } from '../lib/supabase';
import { sanitizeText } from '../utils/sanitization';
export const DocumentTaskService = {
  async list(ownerId,documentId) {
    const { data,error }=await supabase.from('document_tasks').select('*').eq('owner_id',ownerId).eq('document_id',documentId).order('created_at',{ascending:false}).limit(100);
    if(error)throw error;return data || [];
  },
  async save({id,ownerId,documentId,title,notes='',dueOn=null,status='pending',updatedAt}) {
    const payload={title:sanitizeText(title),notes:sanitizeText(notes),due_on:dueOn || null,status};
    if(!payload.title)throw new Error('Informe o título da pendência.');
    let query=supabase.from('document_tasks');
    query=id?query.update(payload).eq('id',id).eq('owner_id',ownerId).eq('updated_at',updatedAt):query.insert({...payload,owner_id:ownerId,document_id:documentId});
    const { data,error }=await query.select().single();
    if(error?.code==='PGRST116'||(!error&&!data))throw new Error('A pendência mudou em outra sessão. Atualize a lista.');
    if(error)throw error;return data;
  },
};
