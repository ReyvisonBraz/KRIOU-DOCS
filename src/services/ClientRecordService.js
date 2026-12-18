import { supabase } from '../lib/supabase';
import { sanitizeFormData, sanitizeText } from '../utils/sanitization';
export const ClientRecordService = {
  async list(ownerId, kind) {
    const { data, error } = await supabase.from('client_records').select('*').eq('owner_id', ownerId).eq('kind', kind).eq('archived', false).order('name').limit(100);
    if (error) throw error;
    return data || [];
  },
  async save({ id, ownerId, kind, name, data, updatedAt }) {
    const payload = { owner_id: ownerId, kind, name: sanitizeText(name), data: sanitizeFormData(data) };
    if (!ownerId || !payload.name) throw new Error('Informe o nome do cadastro.');
    let query = supabase.from('client_records');
    query = id ? query.update({ kind, name: payload.name, data: payload.data }).eq('id', id).eq('owner_id', ownerId).eq('updated_at', updatedAt) : query.insert(payload);
    const { data: saved, error } = await query.select().single();
    if (error?.code === 'PGRST116' || (!error && !saved)) throw new Error('O cadastro mudou. Atualize a lista antes de salvar.');
    if (error) throw error;
    return saved;
  },
};
