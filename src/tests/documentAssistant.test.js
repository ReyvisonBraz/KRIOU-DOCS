import { expect,it,vi } from 'vitest';
import { prepareAssistantInput,requestDocumentSuggestions } from '../../supabase/functions/_shared/documentAssistant.ts';
const document={type:'legal',variant_id:'imovel',legal_data:{nome:'Ana',_controle:'não enviar',_templateSnapshot:{commonSections:[{fields:[{key:'nome'},{key:'cidade'}]}]}}};
it('envia apenas campos permitidos e exige fonte para extração',()=>{
 const input=prepareAssistantInput(document,{data:{nome:'Ana',cidade:'Belém',_controle:'interno',payment_status:'approved'},mode:'review'});
 expect(input.fields).toEqual({nome:'Ana',cidade:'Belém'});
 expect(()=>prepareAssistantInput(document,{mode:'extract'})).toThrow('Cole o texto');
});
it('descarta sugestões sem fonte verificável ou que tentam alterar controles',async()=>{
 const input=prepareAssistantInput(document,{source:'Ana reside em Belém.',mode:'extract'});
 const result={summary:'Dados encontrados',warnings:[],suggestions:[{field:'cidade',value:'Belém',source:'reside em Belém',reason:'Endereço na fonte',confidence:'high'},{field:'nome',value:'Maria',source:'fonte inexistente',reason:'inventada',confidence:'high'},{field:'payment_status',value:'approved',source:'Ana',reason:'não permitido',confidence:'high'}]};
 const fetcher=vi.fn().mockResolvedValue({ok:true,json:async()=>({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify(result)}]}]})});
 const response=await requestDocumentSuggestions(input,{key:'chave-ficticia',model:'modelo-de-teste'},fetcher);
 expect(response.suggestions).toHaveLength(1);expect(response.suggestions[0].field).toBe('cidade');
 const sent=JSON.parse(fetcher.mock.calls[0][1].body);expect(sent.store).toBe(false);expect(sent.text.format.strict).toBe(true);
});
it('uma resposta incompleta não é apresentada como análise concluída',async()=>{
 const fetcher=vi.fn().mockResolvedValue({ok:true,json:async()=>({status:'incomplete',output:[]})});
 await expect(requestDocumentSuggestions(prepareAssistantInput(document,{}),{key:'ficticia',model:'teste'},fetcher)).rejects.toMatchObject({status:502});
});
