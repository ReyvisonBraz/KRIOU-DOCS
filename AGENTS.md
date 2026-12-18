# Instruções para agentes — KRIOU-DOCS

Antes de mexer no projeto, leia este arquivo e `docs/FOCO-PROXIMA-FASE.md`. Eles são a entrada de trabalho compartilhada entre terminais e assistentes. Confira também `git status --short`: há trabalho em andamento no repositório; preserve mudanças existentes e nunca use `git reset`, descarte arquivos ou sobrescreva alterações sem pedido explícito.

## Projeto e ambiente local

- Repositório de trabalho: `/Users/reyvisonbraz/Documents/DEV/KRIOU-DOCS`.
- Todos os terminais devem abrir essa mesma pasta para compartilhar código e estado. Confirme com `pwd`.
- Instale dependências apenas se necessário (`npm install`). O contrato local/offline está em `.env.example`; use `.env.local` localmente e nunca copie segredos para documentação, commits ou mensagens.
- Inicie a interface com `npm run dev`; por padrão o Vite abre em `http://localhost:5173`.
- Modo offline permite revisão visual sem dados reais. Ele não prova que Supabase, RLS ou Edge Functions estão implantados.

## Verificação local

- `npm test` — testes unitários e de componentes.
- `npm run lint` — ESLint.
- `npm run build` — build de produção.
- `git diff --check` — whitespace e conflitos óbvios.
- Migrações 024–032: execute o validador `scripts/check-admin-workspace-db.mjs` e `npm run test:supabase-local` somente com PostgreSQL/Supabase local conforme `docs/FOCO-PROXIMA-FASE.md`. Não aponte para produção.
- E2E autenticado usa contas/serviços e permissões específicas. Leia `docs/runbook-deploy.md` e `docs/sec21-production-rls-runbook.md`; não rode contra produção por conveniência.

## Regras de execução

- Mantenha interface, mensagens e documentação em português, salvo padrão técnico já existente.
- Siga `docs/arquitetura.md`: regras puras em `src/domain/`, comunicação com Supabase em `src/services/`, componentes em `src/components/` e páginas em `src/pages/`.
- Não altere schema ou publique funções remotas sem explicitar o ambiente e validar a autorização. Não publique nem faça deploy por conta própria.
- Não use dados pessoais reais em testes. Para IA externa, só faça chamadas se houver configuração segura, consentimento e autorização explícita para transmitir os dados envolvidos.
- Ao concluir uma sessão, atualize `docs/FOCO-PROXIMA-FASE.md` com mudanças, comandos e resultados, limitações e próximo passo. Relate arquivos principais e não diga que produção foi validada se os testes foram apenas locais.
