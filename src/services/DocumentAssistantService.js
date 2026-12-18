import { supabase } from '../lib/supabase';
export const DocumentAssistantService={
 async review(documentId,{data,source,mode,consent}){
  const {data:result,error}=await supabase.functions.invoke('document-assistant',{body:{documentId,data,source,mode,consent}});
  if(error){let details;try{details=await error.context?.json();}catch{/* Usa erro de transporte. */}throw new Error(details?.error||error.message);}
  if(result?.error)throw new Error(result.error);return result;
 }
};
