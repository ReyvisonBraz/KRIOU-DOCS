# KRIOU-DOCS — guia compartilhado de trabalho

Este é o ponto de retomada para qualquer pessoa, terminal ou IA que trabalhe no KRIOU-DOCS. Leia primeiro `AGENTS.md`, depois este documento. Mantenha aqui o foco e o último estado para que outro terminal possa continuar sem depender do histórico de conversa.

## Onde trabalhar

- Pasta única do projeto: `/Users/reyvisonbraz/Documents/DEV/KRIOU-DOCS`.
- Os terminais compartilham os mesmos arquivos. Abra essa pasta em Antigravity ou outro agente; não crie cópia paralela sem combinar.
- Comece com `pwd` e `git status --short`. A árvore já contém alterações locais em andamento; preserve-as.
- Servidor local: `npm run dev`, normalmente `http://localhost:5173`.
- Modo offline é para desenvolvimento e revisão visual com dados fictícios. Não equivale a homologação do backend.

## Objetivo do produto

O KRIOU-DOCS deve permitir à equipe localizar cliente e documento, conferir dados, editar com facilidade, salvar no perfil correto, emitir um PDF fiel ao documento salvo e recuperar versões anteriores com segurança. A inteligência deve reduzir digitação e erros, mantendo a pessoa no controle das mudanças jurídicas e dos dados pessoais.

## Foco recomendado agora

### P0 — Consolidar o fluxo e reduzir fragilidade

1. Fazer uma revisão integrada da Central de Clientes, Preview, editor legal, serviços e histórico. Fluxos de titular/admin e histórico já passaram no Supabase local com identidades sintéticas; revisar agora os estados de erro e a experiência de operação.
2. Verificar duplicações e responsabilidades: regra de negócio em `src/domain/`, Supabase em `src/services/`, visual em `src/components/` e composição em `src/pages/`.
3. Corrigir os defeitos comprovados sem refatoração ampla de uma vez. Garantir que estados de carregamento, falha, conflito e salvamento fiquem visíveis.

### P1 — Refinar a experiência visual de operação

1. Priorizar uma tela clara: busca, lista de resultados e contexto do cliente/documento. Em 29/10, as abas administrativas foram ajustadas para grade 2×2 em celular e o título virou “Painel Admin”; falta a inspeção visual autenticada da Central, edição e histórico.
2. Abrir edição e detalhes sob demanda. Evitar que histórico, revisão, tarefas, dados reutilizáveis e IA disputem espaço com os campos essenciais.
3. Tornar explícitos o documento selecionado, o estado de pagamento, alterações não salvas, confirmação de salvamento e ação de emissão.
4. Testar larguras desktop e celular, teclado, foco, contraste e mensagens de erro.

### P2 — Fechar o ciclo do histórico

1. No navegador local, testar comparar versões, restaurar com motivo, ver a restauração como nova revisão e reabrir o documento.
2. Conferir concorrência: outra alteração depois da abertura deve impedir salvar/restaurar conteúdo desatualizado e explicar como recarregar.
3. Verificar no PDF código persistente e conteúdo da revisão salva. Não inventar código em prévia não salva.

### P3 — Homologar persistência e autorização

1. Manter a validação no Supabase local; migrations `001`–`032` constam no histórico local. A criação de staging está vedada pelo runbook atual até autorização explícita do responsável.
2. Repetir com identidades fictícias de titular A, titular B e administrador quando novas mudanças afetarem leitura, pesquisa, alteração ou histórico.
3. Verificar as Edge Functions `admin`, `document-history` e `document-assistant`, regras RLS, conflitos e restauração.
4. Registrar configuração necessária sem escrever valores de secrets. Esta etapa não autoriza produção ou deploy.

### P4 — Ativar inteligência somente depois do fluxo confiável

- Revisão determinística é a primeira linha (campos obrigatórios, CPF, datas, variáveis e consistência).
- IA é opcional: requer consentimento, configuração server-side, fonte/justificativa e aprovação campo a campo.
- Importação atual não faz OCR de PDF escaneado. Não prometer extração desses arquivos.
- Cadastros reutilizáveis não devem alterar documentos já emitidos automaticamente.

## O que já está no código local nesta rodada

- Central administrativa para localizar clientes/documentos, abrir e editar campos ou texto em canvas.
- Busca por código e dados textuais, código persistente e metadados de emissão PDF.
- Histórico no banco com autor, papel, motivo, timestamp e revisão; comparação e restauração como nova versão; verificação de conflito.
- Revisão automática e salvamento separado da emissão.
- Cadastros reutilizáveis, tarefas por documento e catálogo versionado de modelos.
- Painel de assistência de IA e importação TXT/PDF com texto selecionável, condicionados à configuração.
- Migrações `024`–`032`, novas Edge Functions e verificadores locais de banco/integração.

Detalhes de produto e decisão anterior: [PLANO-PRODUTO-PROFISSIONAL.md](PLANO-PRODUTO-PROFISSIONAL.md). Diagnóstico original: [REVISAO-FLUXO-CLIENTES.md](REVISAO-FLUXO-CLIENTES.md). Arquitetura e deploy: [arquitetura.md](arquitetura.md) e [runbook-deploy.md](runbook-deploy.md).

## Estado conhecido na retomada — 29/10/2026

- `npm test`: 623 testes passaram em 53 arquivos.
- `npm run lint`: passou.
- `npm run build`: passou; bundle de PDF.js dinâmico gera aviso de chunk grande.
- `git diff --check`: passou.
- `scripts/check-admin-workspace-db.mjs`: 14 grupos passaram em PGlite temporário.
- Portal local offline: fluxo completo em desktop e celular. Em cada viewport, documento fictício foi salvo, reaberto, comparado e restaurado com motivo; revisão 3 preservou a revisão editada anterior. O documento e todas as versões fictícias foram removidos ao final.
- Revisão visual em 390 px identificou navegação e título truncados. Abas agora aparecem em grade 2×2, o cabeçalho usa “Painel Admin” e a página não ultrapassa a largura do viewport (384 px de conteúdo em 390 px). Editor e comparação também foram inspecionados no celular; painel de diferenças empilha os valores em uma coluna e cabe na largura.
- `src/components/UI/layout.jsx` acrescenta o título móvel opcional ao AppNavbar; AdminPage o usa e organiza as abas para celular. Desktop permanece com navegação em linha.
- Após esses ajustes: `npm test` — 622 testes em 53 arquivos; `npm run lint`, `npm run build` e `git diff --check` passaram.
- Na inspeção móvel, a barra de salvamento sticky ocupa parte do fim da janela, mas o diálogo rola internamente até os campos e a comparação; não foi observado corte horizontal.
- **Produção não foi alterada nem validada.** Migrações/funções ainda precisam de homologação antes de publicação. Nenhum dado real foi enviado à IA.
- Atualização em 29/10: Supabase local iniciado. Migrations 001–032 constam no histórico local; 013 e 015 foram marcadas como tratadas apenas no histórico local, sem executar os seeds de identidade. 014 e 016–032 foram aplicadas no banco local. Nenhuma migration remota ou produção foi alterada. `add_onboarding_done.sql` não segue o padrão de nome do CLI e é ignorada; a coluna já é criada na migration 001.
- `.env.local` está configurado para `127.0.0.1:54321`, verificado por `npm run env:check`; Vite local está disponível em `127.0.0.1:5174`. Segredos locais não devem ser copiados para documentação ou logs.
- `npm run test:supabase-local` passou ponta a ponta: criação de admin e dois titulares sintéticos, isolamento RLS, bloqueio de titular na Edge admin, busca por código, edição com revisão, conflito 409, restauração como nova revisão e histórico com autoria. O script removeu as três identidades e os dados associados ao final.
- A busca no teste de integração também foi conferida por nome e CPF fictício formatado (`000.000.000-00`), além do código persistente; os três critérios localizaram o documento sintético.
- A verificação encontrou que SQLSTATE `40001` fazia o PostgREST repetir o conflito até a requisição expirar. A migration `032_document_conflict_error_codes.sql` usa erro de aplicação para esse caso e a Edge Function traduz o conflito para HTTP 409. Teste direcionado: `src/tests/adminDocuments.test.js` — 17 passaram.
- A Central identifica documentos assinados como protegidos, abre diretamente o histórico e oculta os controles de edição. Comparação continua disponível, restauração fica bloqueada; a Edge Function traduz tentativas de edição para HTTP 422 com orientação clara. Testes focados da Central, histórico e regra administrativa — 28 passaram; `npm run lint`, `npm run build` e `git diff --check` passaram (permanece o aviso de chunk PDF.js de 1,6 MB).
- Inspeção autenticada no portal local (390 px e 1440 px) com administrador e contrato sintéticos: Central sem overflow horizontal; editor e histórico abriram; salvamento criou revisão; comparação confirmou uma única mudança de título. O cabeçalho móvel foi reorganizado, placeholder da busca reduzido, revisão automática recolhida na aba de campos e ferramentas de IA/tarefas removidas da aba Histórico.
- A inspeção detectou que `_templateSnapshot` aparecia como centenas de diferenças no comparador apesar de não ser dado editável do cliente. `compareDocumentVersions` agora ignora esse metadado preservado; os campos do documento, canvas e base legal continuam comparáveis. No caso inspecionado, as diferenças passaram de 515 para 1.
- A sessão visual foi encerrada e a conta, documento e histórico sintéticos foram removidos por `npm run test:supabase-local -- --cleanup` (1 conta removida; documentos e versões em cascata).
- Validação após esses ajustes: 32 testes focados passaram; `npm run lint`, `npm run build` e `git diff --check` passaram. O aviso conhecido de chunk PDF.js continua.
- O script `scripts/check-local-workspace.mjs` aceita `--cleanup` para remover somente identidades com padrão sintético estrito `kriou-{admin|titular-a|titular-b}-<uuid>@example.test`, caso uma execução seja interrompida.
- O stack local emite o aviso do Supabase CLI de que os serviços usam portas em `0.0.0.0`; manter somente dados fictícios e encerrar o stack quando não estiver em uso.
- Revisão do callback de restauração: `DocumentHistoryPanel` agora aguarda a sincronização do chamador. Se a gravação já foi concluída e a recarga falhar, informa isso explicitamente e impede repetir a restauração com estado desatualizado. Teste de regressão adicionado.
- Após a correção do callback: `npm test` — 623 testes em 53 arquivos; `npm run lint`, `npm run build` e `git diff --check` passaram. O build mantém o aviso do chunk PDF.js (~1,6 MB).

## Próxima tarefa

Fazer teste moderado de usabilidade com perfis leigo e técnico em desktop e celular (390 px): localizar modelo, preencher, voltar para corrigir, salvar e reabrir rascunho. Registrar hesitações e revisar ajuda contextual, exemplos e máscaras. Usar apenas dados fictícios. Depois, revisar a resposta segura da assistência de IA sem configuração server-side; não fazer chamadas externas com dados sintéticos. Staging exige autorização conforme `docs/runbook-deploy.md`; produção permanece fora do escopo.

## Revisão de design e fluxo do cliente — 29/10/2026

- Identificado no Dashboard que atalhos de administrador apareciam também para titulares comuns. Os dois caminhos administrativos agora só são renderizados quando `profile.role === "admin"`; criação de currículo continua disponível para clientes.
- O título do cabeçalho do Dashboard é um elemento React, não uma string. No celular isso produzia um rótulo acessível inválido (`[object Object]`) e um logotipo comprimido. O `AppNavbar` agora recebe `mobileTitle="Kriou Docs"` e oferece um nome acessível textual.
- O botão principal abria a seleção de modelos, não um contrato específico. O rótulo agora diz “Criar documento jurídico”, preparando a expectativa para a escolha do modelo.
- No editor jurídico, cada grupo de partes/seção já ocupa uma etapa, mas os indicadores deixavam avançar direto para etapas futuras e ignorar campos obrigatórios. Etapas futuras agora ficam desativadas; etapas anteriores continuam navegáveis. O editor de currículo já validava antes de avançar e só permite retornar a etapas concluídas.
- Campos não obrigatórios agora ficam dentro de “Dados adicionais opcionais”, com quantidade e texto explicando que podem ser ignorados. Se o rascunho já tiver um desses valores, o grupo abre inicialmente para não esconder informação existente. Aplica-se também às partes adicionais.
- A estrutura continua progressiva: selecionar modelo/variante, preencher grupos menores, revisar e então abrir Canvas. O próximo ganho de produto é revisar e padronizar os textos de ajuda por campo, reduzir duplicação de dados entre partes e testar com pessoas sem familiaridade com documentos digitais.
- Higiene: sessão fictícia encerrada; 1 conta sintética removida pelo limpador local; arquivo temporário de semeadura apagado.
- Validações: `git diff --check`, `npm run lint`, `npm test -- --run` (628 testes em 53 arquivos) e `npm run build` passaram. Build mantém aviso conhecido de chunk PDF.js (~1,6 MB); Node também imprime aviso de depreciação de `module.register()`.

## Continuação da revisão de UX — 29/10/2026

- Inspeção autenticada em desktop (1439 px) e celular (391 px): o Dashboard não tem rolagem horizontal; busca e ações principais aparecem antes do contato de documento personalizado. A ordem visual foi alinhada sem retirar o canal de atendimento.
- No editor jurídico, o cartão de variante usa toda a largura móvel. O título do documento fica legível no cabeçalho móvel; o status redundante do cabeçalho some em celular e continua visível na barra inferior.
- O Canvas não mostra mais um atalho sem ação antes do preenchimento. O atalho de expansão do Canvas em desktop aparece na revisão e usa o mesmo avanço validado. “Preencher com dados de demonstração” só aparece em build de desenvolvimento.
- “Orientações úteis antes de assinar” fica recolhido inicialmente; ao expandir, as cinco notas continuam disponíveis. A antiga faixa aberta ocupava boa parte da tela e aparecia repetida dentro de cada seção.
- A descrição das etapas de participantes agora usa linguagem correta (“primeira parte”), e os nomes de ícones não aparecem mais como texto cru.
- Participantes adicionais são progressivos: uma única ação “Adicionar outra pessoa” revela o próximo formulário; a terceira pessoa permanece escondida até ser solicitada. “Recolher” substituiu “Remover”, pois o controle apenas fechava o painel e não apagava os dados.
- Ao adicionar uma pessoa, nome e CPF passam a ser essenciais. O editor mostra asteriscos e impede avançar se estiverem vazios. Teste visual confirmou mensagens separadas para os campos da primeira e segunda pessoa. O progresso mudou de `0/24 campos` para `0/2 essenciais` e `0/4 essenciais` conforme participantes ativos; campos opcionais não inflacionam o total.
- Grupo de dados opcionais foi aberto e fechado; a tela continuou em 391 px sem overflow. Duas pessoas ativas e erros de validação também foram conferidos em 1439 px sem overflow.
- Higiene: as sessões foram encerradas, contas sintéticas removidas por ID exato e scripts temporários apagados; nenhum documento foi salvo. Nenhum serviço externo foi chamado.
- Validação final após editor e Dashboard: `git diff --check`, `npm run lint`, `npm test -- --run` (628 testes em 53 arquivos) e `npm run build` passaram; permanece o aviso de chunk grande do PDF.js.

## Revisão de orientações dos modelos — 29/10/2026

- A contagem de campos por etapa não apontou outra seção individual acima de dez campos; contratos com várias partes continuam sendo o maior fluxo, agora progressivo. Compra e venda pode ter até três partes por papel, mas a interface abre uma de cada vez.
- Revistos os avisos que aparecem para clientes em compra e venda, locação, procuração, doação, recibo, união estável, autorização de viagem, comodato, permuta e prestação de serviços. Foram removidas generalizações frágeis (por exemplo, tratar 30 meses como mínimo de qualquer locação residencial, prazo fixo universal para guardar recibos, revogação irrestrita de mandato e ITCMD uniforme entre estados).
- Notas comuns e notas da variante são combinadas no editor e continuam a acompanhar o modelo pelo `TemplateService`/publicações, que mesclam e persistem a definição como objeto completo. O aviso aparece uma vez no primeiro grupo do formulário, fica recolhido por padrão e agora esclarece que a orientação é geral e deve ser confirmada para o caso concreto.
- Orientações específicas foram adicionadas para compra de imóvel/terreno/veículo, locação comercial, procuração para atuação judicial e cláusulas de usufruto/reversão em doação. A troca entre variantes recalcula as notas exibidas.
- Fontes consultadas para corrigir os textos: [Código Civil (Planalto)](https://www.planalto.gov.br/ccivil_03/leis/2002/l10406compilada.htm), [Lei do Inquilinato (Planalto)](https://www.planalto.gov.br/ccivil_03/leis/l8245.htm), [Código de Trânsito Brasileiro (Planalto)](https://www.planalto.gov.br/ccivil_03/leis/l9503compilado.htm), [Resolução CNJ 295/2019](https://atos.cnj.jus.br/atos/detalhar/3015), [Provimento CNJ 103/2020](https://atos.cnj.jus.br/atos/detalhar/3335) e [Código de Processo Civil (Planalto)](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2015/lei/l13105.htm). Isso é uma revisão de redação informativa e não substitui validação jurídica dos modelos e cláusulas por profissional responsável.
- Arquivos desta fatia: `src/data/documents/*.js`, `src/pages/LegalEditorPage.jsx`, `src/components/UI/legal-helpers.jsx` e este guia de retomada.
- Validação: `git diff --check`, `npm run lint`, `npm test` (628 testes em 53 arquivos) e `npm run build` passaram. Build mantém aviso de chunk maior que 500 kB, principalmente PDF.js (~1,6 MB); Node emite avisos de depreciação/experimental do ambiente de testes.
- Ambiente: revisão estática e validações locais; nenhuma chamada externa com dados pessoais, alteração remota, staging ou produção.

## Continuação da revisão visual e de rascunhos — 29/10/2026

- Conferidas no navegador as orientações gerais e as notas das variantes de compra de veículo, venda de imóvel, locação comercial e procuração ad judicia. As notas aparecem uma vez, começam recolhidas e podem ser expandidas; a troca de variante atualiza o conteúdo.
- Rascunho jurídico com dados fictícios foi salvo, reaberto e editado. A revisão visual encontrou o título atualizado sem atualizar o nome do modelo no cartão; a gravação agora persiste ambos corretamente.
- Corrigido o catálogo local: ativações feitas no Studio administrativo não chegavam à lista do cliente quando não havia publicação remota. A verificação local confirmou a mudança de um para três modelos ativos e o retorno ao catálogo inicial ao desativar os dois modelos de teste.
- Corrigidos cartões de rascunho vazios e sua reaparição após exclusão. Os autosaves só são considerados documentos quando têm conteúdo significativo; apagar um rascunho também limpa a cópia local e a persistida. Após logout/login, o espaço de trabalho de teste permaneceu vazio.
- O grupo de campos opcionais agora controla a expansão em componente próprio, sem a prop inválida `defaultOpen`; o ícone `Scale` ausente também foi registrado. Um teste de identidade que comparava timestamps com precisão de milissegundos foi estabilizado para comparar os dados da revisão.
- Validação: `npm test` — 632 testes em 55 arquivos; `npm run lint`, `npm run build` e `git diff --check` passaram. O build mantém o aviso de chunk PDF.js (~1,6 MB) e o aviso de depreciação do Node.
- Ambiente: execução visual offline no navegador e verificações locais com dados fictícios. Nenhuma chamada externa, staging ou produção.

## Ajuda contextual e acessibilidade de formulários — 29/10/2026

- Os campos legais agora têm rótulos associados aos controles, indicação programática de obrigatoriedade e estado inválido, além de ligação direta entre mensagem de erro e campo. As mensagens de erro também são anunciadas como alertas.
- Ajuda contextual agora informa expansão ao leitor de tela, pode ser fechada com Escape e seus botões não submetem o formulário. Texto de exemplo e erro ficaram um pouco maiores para melhorar a leitura.
- Revisados textos compartilhados de nome e CPF: removidas afirmações absolutas de que o CPF é obrigatório em todo contrato ou garante validade jurídica, mantendo a orientação útil e clara.
- Testes de componente cobrem associação de rótulo/erro e abertura/fechamento por Escape. Na inspeção do fluxo real apareceu uma mensagem de erro obrigatória que persistia depois de corrigir o campo; agora ela desaparece assim que o valor é preenchido.
- Inspeção visual offline em 390×844 e 1440×900: sem overflow horizontal. No celular, a ajuda contextual abre acima do campo quando necessário, respeita as barras fixas e rola internamente. Campos opcionais abrem e o fluxo permite avançar e voltar mantendo os valores.
- Validação: `npm test` — 634 testes em 56 arquivos; `npm run lint`, `npm run build` e `git diff --check` passaram. Permanece o aviso de chunk do PDF.js (~1,6 MB) e avisos do Node usados pelo ambiente de testes.
- Ambiente local offline; nenhuma chamada externa, staging ou produção. Um rascunho com dados inteiramente fictícios foi criado para concluir o caminho de saída e arquivado; ele pode ser restaurado pelo filtro “Arquivados”.

## Etapas do formulário e nomes próprios — 29/10/2026

- O indicador de etapas agora prioriza a posição atual, o nome completo da etapa e uma barra fina de progresso. “Ver etapas” expande uma lista no fluxo (sem popup sobre os campos), sinaliza etapa atual/concluída/bloqueada e permite retornar às etapas já liberadas. O rodapé fica com o essencial preenchido e o estado de salvamento, sem repetir o título da etapa.
- Campos identificados como nome de pessoa dão uma dica `autoCapitalize="words"` no teclado móvel e, depois de digitados em minúsculas, oferecem uma sugestão opcional. A sugestão preserva acentos, hífens e apóstrofos, mantém partículas comuns como “da/de” em minúsculas, e só substitui o valor quando a pessoa aciona “Usar sugestão”. Não se aplica a campos de recebedor/pagador que também aceitam razão social.
- Inspeção no navegador local offline: lista de etapas expandida no editor de compra e venda; fluxo de veículo aberto; sugestão “ana da silva” → “Ana da Silva” conferida sem alteração automática e aplicada somente após clique. O valor sintético foi limpo imediatamente. Esta sessão confirmou visualmente o editor em desktop; a responsividade móvel permanece coberta pelas regras CSS e pelas inspeções anteriores do editor, mas não foi redimensionada nesta sessão.
- Validação: `npm test -- --run` — 639 testes em 57 arquivos; `npm run lint`; `npm run build`; `git diff --check` passaram. Build mantém aviso de chunk PDF.js (~1,6 MB); Node mostra avisos de depreciação/ambiente de testes.
- Ambiente local offline; servidor encerrado. Nenhuma chamada externa, staging ou produção.
- Arquivos principais: `src/pages/LegalEditorPage.jsx`, `src/components/UI/legal-helpers.jsx`, `src/domain/documents/nameCapitalization.js`, `src/data/documents/_shared.js` e `src/data/documents/autorizacao-viagem.js`.
- Próximo passo: revisar a experiência móvel em largura de 390 px com a lista de etapas aberta e validar o fluxo com os perfis leigo e técnico seguindo [ROTEIRO-TESTE-USABILIDADE.md](ROTEIRO-TESTE-USABILIDADE.md).

## Qualificação de pessoas nos contratos — 29/10/2026

- A revisão identificou que RG/documento de identidade e estado civil estavam como opcionais na fábrica compartilhada usada pela maioria dos modelos jurídicos, embora façam parte da qualificação exibida nos textos contratuais. Agora são campos essenciais para cada pessoa física principal; a identificação aceita RG, CIN ou documento equivalente e pede conferência conforme os documentos da pessoa.
- Em grupos com participantes adicionais (compra e venda), nome, CPF, documento de identidade e estado civil passam a ser exigidos quando a pessoa adicional é ativada. Campos de menor e acompanhante na autorização de viagem permanecem condicionais, pois podem não possuir RG ou nem sempre participar do documento. Partes representadas por pessoa jurídica não recebem campos pessoais.
- A regra controla a conclusão do formulário; continua possível salvar um rascunho incompleto para retomada. Não se alterou o texto para afirmar que a falta de RG ou estado civil invalida automaticamente um contrato.
- Testes focados: `src/data/documents/_shared.test.js`, integridade de modelos e revisão — 81 passaram. Validação completa: `npm test -- --run --reporter=dot` — 641 testes em 58 arquivos; `npm run lint`, `npm run build` e `git diff --check` passaram. Build mantém aviso conhecido de chunk PDF.js (~1,6 MB); Node imprime avisos de depreciação/ambiente de testes.
- Arquivos principais: `src/data/documents/_shared.js`, `src/data/documents/_shared.test.js` e `src/pages/LegalEditorPage.jsx`.
- Próximo passo: revisar se as opções de estado civil cobrem a terminologia que a equipe deseja usar e validar o bloqueio dos quatro dados ao incluir uma parte adicional.

## Saída da prévia A4 no formulário — 29/10/2026

- Corrigido o controle da prévia em duas colunas: antes, o botão para ocultar a folha A4 ficava escondido abaixo do breakpoint desktop. Agora “Ver prévia A4 / Fechar prévia A4” está disponível em todas as larguras, anuncia o estado via `aria-pressed`, e o próprio painel oferece “Fechar prévia”.
- A prévia empilha abaixo do formulário em telas menores, evitando a coluna fixa de 380 px que poderia exceder a tela do celular. A edição em tela inteira continua tendo a ação “Concluir edição”.
- Reprodução no navegador local offline: abri a prévia no editor, confirmei o cabeçalho e fechei pelo botão dentro da folha; a folha desapareceu e o controle superior voltou a “Ver prévia A4”. Não alterei nem limpei o rascunho pré-existente que apareceu nessa sessão.
- `npm run lint`, `npm run build` e `git diff --check` passaram. O build mantém o aviso de chunk PDF.js (~1,6 MB). A conferência visual desta sessão foi no desktop; o breakpoint móvel foi ajustado e validado no build, mas não redimensionado visualmente.
- Servidor local offline encerrado; nenhuma chamada externa, staging ou produção.
- Arquivo principal: `src/pages/LegalEditorPage.jsx`.

## Acompanhamento de etapas no preenchimento — 29/10/2026

- A lista anterior usava `<details>` controlado pelo React e sincronizava `open` via `onToggle`, o que podia deixar o abre/fecha instável. Foi substituída por botão explícito com `aria-expanded` e conteúdo condicional.
- Em modo compacto, as etapas anteriores ficam visíveis numa trilha “Concluídas”; cada item permite voltar àquela etapa. “Todas as etapas” expande o mapa completo, e “Minimizar etapas” retorna à trilha resumida. As etapas futuras permanecem desativadas até os requisitos de avanço serem cumpridos.
- Validação estática: `npm run lint`, `npm run build` e `git diff --check` passaram. Build mantém aviso conhecido de chunk PDF.js (~1,6 MB). O editor carregou localmente após o ajuste de JSX; a interação de abrir/fechar será conferida no fluxo visual seguinte.
- Ambiente local offline; sem staging ou produção.
- Arquivo principal: `src/pages/LegalEditorPage.jsx`.

## Reformulação visual do sistema — 29/10/2026

- Iniciada a revisão transversal da identidade visual com uma paleta “papel, grafite e verde”: fundo claro neutro, superfícies brancas, texto de alto contraste, verde profundo para ações, dourado discreto para apoio e vermelho reservado a erro/risco. Tema escuro continua disponível em tons de carvão e sálvia; novas instalações iniciam no tema claro.
- Tokens globais, fontes, campos, botões, cartões, foco, navegação inferior, tema, login, página inicial, seleção de modelos, dashboard, perfil, editor de currículo/jurídico, checkout e canvas foram alinhados para reduzir neon, gradientes intensos, sombras excessivas e movimentos grandes. Cartões e seletores usam elevação mais sutil; feedback de teclado mantém anel de foco visível.
- A seleção de modelos e as categorias agora usam superfícies coerentes com o tema, sobreposições e modais mais leves e cores de atenção sem reaproveitar a cor primária como alerta. O rodapé fixo do formulário ganhou sombra mais leve e cores de foco adequadas ao fundo.
- Validação local: `npm run lint`, `npm run build` e `git diff --check` passaram. O build ainda aponta chunks de PDF.js acima de 500 kB; esse aviso já é conhecido e não foi tratado nesta fatia.
- Inspeção pelo navegador local confirmou o Dashboard carregando no modo offline. A sessão existente está em tema escuro e exibe dados pré-existentes; não foram editados, removidos nem salvos. O fluxo visual completo da seleção de modelos e o tema claro em 390 px ainda precisam de inspeção dedicada, sem tocar em documentos da conta.
- Sem staging, produção ou chamadas externas. Nenhuma mudança de schema nesta fatia.
- Próximo passo: conferir visualmente Landing, seleção de modelos e formulário em 390 px e desktop, então fazer uma passada final em estados vazios, erro e diálogos. Com essa revisão, substituir gradualmente os estilos inline antigos que ainda destoam da nova linguagem visual.

## Próximos ganhos de UX

1. Aplicar [ROTEIRO-TESTE-USABILIDADE.md](ROTEIRO-TESTE-USABILIDADE.md) com perfis leigo e técnico. A inspeção automatizada não substitui observar participantes reais; registrar hesitações com dados fictícios.
2. Revisar Dashboard, editor jurídico e Canvas em ambas as larguras, observando a preservação de valores ao reabrir rascunhos.
3. Revisar os documentos por quantidade de campos essenciais, especialmente compra e venda, locação e procuração. A divisão visual não substitui a validação jurídica do conteúdo/modelos.

## Critério de pronto para uma fatia

- Fluxo funciona do começo ao fim no ambiente local ou de homologação correto.
- Permissões e concorrência foram verificadas no servidor/banco quando aplicável.
- UI comunica sucesso, erro e estado pendente; layout não quebra em celular.
- Testes, lint e build relevantes passam. Não afirmar validações que não foram executadas.
- Este arquivo é atualizado com estado, limitações e próximo passo.

## Modelo curto de passagem entre terminais

Ao terminar uma sessão, atualize este bloco:

```text
Data:
Objetivo concluído:
Arquivos/áreas alterados:
Validações executadas e resultado:
Pendências ou limitações:
Próximo passo recomendado:
Ambiente usado (offline/local/staging/produção):
```

Não use produção como ambiente de teste local. Não comite ou descarte alterações de outro terminal sem combinar com o responsável.
