# KRIOU-DOCS: evolução para uma operação profissional

Data: 28/10/2026.

## Decisão de produto

O foco inicial é uma operação assistida: equipe atendendo vários clientes, com acesso individual dos clientes aos próprios documentos. Essa é uma hipótese de trabalho até confirmação do responsável pelo produto.

A experiência principal deve ser: localizar cliente ou documento → conferir dados → editar → salvar no cadastro correto → emitir a versão correspondente. A inteligência deve diminuir digitação, omissões e retrabalho, com revisão humana das mudanças relevantes.

## Ordem de entrega

| Prioridade | Entrega | Benefício e critério de aceite |
| --- | --- | --- |
| 1 | Central de clientes e documentos | Busca paginada no servidor, filtro por proprietário, conteúdo aberto sob demanda, edição preservando dono/código/pagamento, falhas visíveis. |
| 2 | Identificação e emissão consistentes | Código persistente e único atribuído no servidor; código pesquisável igual ao impresso. Segunda emissão reproduz o documento salvo. Separar salvar de baixar. |
| 3 | Cadastro reutilizável de pessoas e bens | Compradores, vendedores, testemunhas, empresas e imóveis podem ser reutilizados. Mostrar documentos relacionados sem confundir parte citada com titular da conta. Alterar um cadastro não modifica documentos antigos automaticamente. |
| 4 | Revisão automática antes da emissão | Sinalizar campos obrigatórios, variáveis não resolvidas, CPF inválido, datas invertidas, valores divergentes e texto personalizado que precisa de conferência após mudar campos. Bloqueio apenas para erro impeditivo; avisos explicam o ajuste. |
| 5 | Histórico, comparação e recuperação | Registrar autor, motivo, data e versão; comparar alterações. Restaurar cria nova versão, preservando as anteriores. Documento assinado requer fluxo próprio de nova versão/aditivo. |
| 6 | Modelos compartilhados e versionados | Modelos no banco com rascunho/publicado, prévia e teste. Publicação afeta documentos novos; os existentes preservam sua estrutura e versão. |
| 7 | Operação e acompanhamento | Status documental separado de pagamento; tarefas, responsáveis, vencimentos e pendências. Links e mensagens ao cliente somente mediante ação autorizada. |
| 8 | Assistência de IA e importação | Extração de dados de anexos com origem e confiança, resumo de alterações e sugestões de redação com comparação antes/depois. A pessoa aprova antes de aplicar. |

## Implementação desta rodada

Criada a aba Central de Clientes no painel, com seleção de cliente, paginação, busca documental por código/dados/conteúdo e editor de campos ou canvas.

O backend ganhou ações administrativas explícitas para listar, abrir, salvar, consultar, comparar e restaurar versões. O papel administrativo é verificado antes do roteamento. Listagens retornam metadados; formulário e texto são carregados apenas ao abrir um documento. O cliente também tem um endpoint autenticado para consultar e restaurar o próprio histórico.

A migração 024 prepara busca textual normalizada e salvamento administrativo transacional com controle de concorrência. A migração 025 registra cada alteração relevante pelo trigger do banco, incluindo alterações do titular, com autor, papel, motivo, data e número de revisão. Restaurar uma versão cria outra versão e mantém histórico; há comparação antes/depois e motivo obrigatório. Edições concorrentes são recusadas. Documento assinado não aceita alteração de conteúdo por esse fluxo. Proprietário, código e pagamento não são editáveis por esse caminho. As restrições existentes para identidade de documentos pagos continuam válidas.

As migrações 026–031 acrescentam códigos persistentes com aliases pesquisáveis, cadastros reutilizáveis de partes/bens, catálogo compartilhado de modelos com rascunhos e publicações versionadas, tarefas por documento, reserva limitada para assistência de IA e exclusão de metadados de template das regras de identidade paga. Documentos novos guardam uma cópia do modelo para preservar sua estrutura; alterar cadastro reutilizável não altera documentos já salvos. PDF usa o código persistido e mostra prévia sem código quando ainda não foi salvo. Salvar e emitir são ações distintas.

A revisão automática verifica campos obrigatórios, CPF, datas, valores, variáveis pendentes e texto do canvas alterado. Erros impeditivos bloqueiam emissão. A IA opcional retorna sugestões estruturadas para aprovação individual; requer configuração de `OPENAI_API_KEY` e `OPENAI_REVIEW_MODEL` no ambiente da função, consentimento explícito por análise e limite por ator. O conteúdo não é salvo na tabela de limites. A importação aceita TXT e PDF com texto selecionável; não faz OCR de documento escaneado. Nenhuma chamada externa de IA foi feita nesta rodada.

Também foi removida a presunção de pagamento aprovado no retorno do salvamento: a interface usa a situação devolvida pelo banco.

## Limites que permanecem

- A lista de contas de clientes ainda parte dos usuários que possuem login. Os cadastros reutilizáveis guardam partes e bens, mas não substituem uma carteira de atendimento com ficha/contato para clientes sem conta.
- O editor renderiza os campos existentes do documento. A inclusão guiada de novas partes e campos condicionais deve reutilizar o formulário de modelos numa próxima etapa.
- A aplicação de cadastro de empresa a um documento foi deixada desativada até existir compatibilidade explícita entre campos da entidade e campos jurídicos do modelo, evitando preencher CPF em campo de CNPJ.
- A correção de identidade paga no fluxo do administrador permanece sujeita às regras transacionais de proteção; casos sensíveis podem exigir operação administrativa dedicada. O fluxo do titular exibe confirmação antes da primeira correção sensível.
- A aba antiga Todos os Documentos mantém seu comportamento anterior. A Central de Clientes é o caminho novo para operação administrativa; a migração definitiva da aba antiga depende de cobrir também download, duplicação e exclusão.
- A interface local tem simulação offline. Ela serve para revisão visual e não substitui a validação do backend com autenticação real.

## Qualidade e velocidade

Entregar fatias completas do fluxo, usando componentes existentes. Uma fatia só fica pronta quando salvar/reabrir funciona e falhas não são apresentadas como sucesso. Acesso entre clientes, pagamento e histórico precisam de testes no servidor e no banco, além da interface.

Indicadores propostos, ainda não medidos: tempo para localizar e corrigir um documento; quantidade de digitações repetidas; taxa de reemissão por erro; falhas de salvamento; divergências entre PDF e cadastro. As metas devem ser definidas com uso real e não com estimativas de desenvolvimento.

Não iniciar assinatura eletrônica própria, cobrança recorrente, WhatsApp automatizado ou troca de stack nesta fase: cada um exige um produto e operação adicionais. Integrações entram quando houver necessidade comprovada.

## Validação e ativação

A aplicação precisa das migrações `024` a `031`, atualização da função `admin` e deploy das funções `document-history` e `document-assistant` antes da liberação. Para IA, configurar os dois segredos acima no servidor. Esta rodada não publicou nem alterou banco de produção.

A validação de SQL pode rodar em PostgreSQL temporário via PGlite, sem conectar a um servidor externo. Instalar `@electric-sql/pglite` em uma pasta temporária e executar `scripts/check-admin-workspace-db.mjs` com `KRIOU_PGLITE_ROOT` apontando para a raiz do pacote. O script aplica as migrações documentais necessárias em memória e verifica busca, permissões, preservação de proprietário/pagamento, conflito de versões e rollback das restrições pagas.

Antes da publicação: homologar com dois clientes e um administrador reais; confirmar que o cliente comum recebe 403 nas ações administrativas, que a edição fica na conta original e que o histórico não fica exposto ao cliente comum. Não usar dados pessoais reais nos testes.

## Referências pesquisadas

- [PandaDoc — Version history](https://support.pandadoc.com/en/articles/9714571-version-history): referência para consulta/restauração de versões e tratamento de documentos já enviados.
- [PandaDoc — Audit trail](https://support.pandadoc.com/en/articles/9714819-review-audit-trail-for-sent-documents): referência para rastrear mudanças de estado e ações.
- [Docusign — Templates](https://www.docusign.com/templates): referência para padronizar geração recorrente por modelos.
- [Supabase — Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security): operações privilegiadas permanecem no servidor, com autorização explícita.
- [PostgreSQL — Generated columns](https://www.postgresql.org/docs/16/ddl-generated-columns.html): base técnica do campo de busca derivado e persistido.

As prioridades acima são decisões para o KRIOU-DOCS, não funcionalidades já existentes nem exigências dessas referências.

## Resultado da validação desta rodada

- 622 testes passaram em 53 arquivos; `npm run build` concluiu; `git diff --check` passou.
- O validador PostgreSQL/PGlite passou nos 14 grupos, cobrindo busca, salvamento, conflitos, papéis, whitelist, identidade paga, permissões, restauração como nova versão, aliases/código persistente, isolamento de cadastros, publicação de modelos, tarefas, limite de IA e metadados pagos.
- A Central e a tela de comparação do histórico foram abertas no portal local em modo offline usando documento fictício; o documento e o registro de versão foram removidos após a inspeção. A interface de restauração não foi exercitada no navegador; sua transação e conflitos foram verificados no PostgreSQL temporário e a tela tem teste de componente.
- `npm run lint` passou sem erros.
- A revisão visual local não confirma deploy, políticas nem credenciais do Supabase de produção. O backend publicado e permissões reais de duas contas precisam de homologação antes da ativação em produção.
