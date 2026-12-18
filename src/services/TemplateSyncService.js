import { supabase } from '../lib/supabase';
import { TemplateService } from './TemplateService';
export const TemplateSyncService = {
  async syncPublished() {
    const { data, error } = await supabase.from('template_publications').select('id,definition,revision').order('id');
    if (error) throw error;
    TemplateService.applyPublished(data || []);
    return data || [];
  },
  async getDraft(id) {
    const { data, error } = await supabase.from('template_drafts').select('*').eq('id',id).maybeSingle();
    if (error) throw error;
    return data;
  },
  async saveDraft(definition, expectedRevision) {
    const { data, error } = await supabase.rpc('kriou_save_template_draft',{p_id:definition.id,p_definition:definition,p_expected_revision:expectedRevision});
    if (error) throw new Error(error.code==='40001'?'O rascunho mudou em outra sessão. Reabra o modelo.':error.message);
    return data;
  },
  async publish(id, expectedRevision) {
    const { data,error } = await supabase.rpc('kriou_publish_template',{p_id:id,p_expected_revision:expectedRevision});
    if(error)throw new Error(error.message);
    await this.syncPublished();
    return data;
  },
};
