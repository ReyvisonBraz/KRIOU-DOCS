# Revisão do fluxo de documentos por cliente

Data: 28/10/2026. Escopo: código local e inspeção do portal local; sem validar permissões ou migrações aplicadas na produção.

## Resultado

O sistema agora cobre o fluxo principal de gestão e edição por cliente no código local. A ativação ainda depende de aplicar as migrações e funções no ambiente Supabase e homologar com contas reais.

| Necessidade | Evidência e situação |
| --- | --- |
| Encontrar documentos por código, nome, CPF, RG e outros campos | Busca documental paginada no backend cobre código atual, aliases, formulário e dados textuais do canvas, com normalização de acentos e pontuação. A lista de contas de cliente ainda depende do cadastro de usuários existente. |
| Abrir documentos prontos | A Central de Clientes carrega formulário e canvas apenas ao abrir, sem misturar titular da conta com as partes citadas. |
| Salvar edições do próprio documento | Preview separa salvar de baixar, preserva ID e verifica acesso/conflito antes da emissão. Revisão automática bloqueia erros impeditivos. |
| Ficha individual de cliente | A Central apresenta os documentos por conta. Há também cadastro reutilizável de partes e bens; carteira independente para atendimento sem login permanece como evolução. |
| Consultar documentos como administrador | Ações administrativas passam por validação de papel no servidor; busca retorna metadados e o detalhe é carregado sob demanda. Falhas são apresentadas à equipe. |
| Editar documentos de outro cliente | O salvamento administrativo preserva proprietário/código/pagamento, exige motivo e rejeita versão concorrente. Restrições de identidade paga continuam ativas. |
| Localizar pelo código impresso no PDF | O código é persistente e atribuído pelo banco; códigos legados duplicados viram aliases pesquisáveis. PDFs de prévia não salva não inventam código. |
| Usar os mesmos modelos em outros dispositivos | Rascunhos e publicações versionadas têm tabelas/RPC administrativas; publicação atualiza catálogo para documentos novos e os existentes preservam snapshot do modelo. |
| Histórico e recuperação | Trigger de banco registra autor, motivo, data e revisão nas alterações relevantes do titular e do administrador. Interface permite comparar e restaurar criando uma nova versão. |
| Acompanhar tarefas | Tarefas e prazos por documento são compartilhados com o titular, com status simples e sem alterar pagamento. |
| Assistência inteligente | Revisão determinística e sugestões opcionais de IA com consentimento, campos permitidos, origem/confiança e aplicação uma a uma. Depende de configuração do servidor; importação PDF não inclui OCR. |

## Fluxo recomendado

1. Buscar conta/cliente ou documento pelo código e pelos dados localizáveis das partes.
2. Abrir os documentos, histórico, tarefas e campos reutilizáveis do cliente.
3. Editar campos ou texto no canvas e revisar alertas.
4. Salvar no mesmo documento e proprietário; cada alteração aparece no histórico com motivo e versão.
5. Comparar versões ou restaurar uma versão anterior como uma nova revisão.
6. Gerar PDF usando o código persistido; reabrir o documento mantém a versão e o modelo salvos.

A conta dona do documento e as pessoas citadas nele são conceitos diferentes: comprador, vendedor e testemunha também precisam ser pesquisáveis sem mudar o proprietário.

## Próxima implementação

Próxima etapa: aplicar em homologação as migrações 024–031, publicar as funções Edge, validar isolamento entre duas contas e testar restauração/conflito usando dados fictícios. Configurar segredos de IA somente se o recurso for ativado.

Não se deve ampliar RLS para todos os usuários para viabilizar o painel. As ações administrativas devem ser explicitamente autorizadas no servidor.

## Histórico de alterações

O histórico faz parte do fluxo central: a migração 025 captura snapshots no banco para alterações de conteúdo, arquivamento e restauração; associa identidade e papel do autor quando disponíveis e mantém número de revisão. Motivo vazio é recusado nas rotas de salvamento e restauração. A tela mostra versões paginadas, compara snapshot e estado atual e exige confirmação explícita para restaurar. A restauração preserva proprietário, código e estado de pagamento e é ela própria registrada como nova versão. Conteúdo assinado não é substituído por restauração.

Uma edição concorrente entre abrir e salvar falha com conflito de versão. O administrador precisa recarregar antes de tentar novamente. O histórico de auditoria de documentos já existentes começa quando a trigger é instalada; não há como reconstruir versões anteriores que não foram capturadas.
