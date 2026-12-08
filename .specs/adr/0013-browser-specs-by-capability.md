# 0013. Os specs de navegador ficam em `src/<capacidade>/`, sem pasta `e2e`

- **Status:** Accepted (dono, 2026-12-07). Decidido pelo dono do repositório.
- **Date:** 2026-12-07
- **Origin:** pedido do dono em 2026-12-07, na conversa de movimentação dos specs: primeiro "não use e2e folder, escreva direto em src/tasks", depois "ADRs devem atualizar a path", e por fim a escolha de mover todos os specs existentes agora.
- **Supersedes:** ADR-0012, só a linha do caminho dos specs (`src/e2e/<capacidade>/`). O resto da ADR-0012 (a suíte em `apps/playwright`, o runner kind) segue valendo.

## Context

- A ADR-0012 pôs os specs em `src/e2e/<capacidade>/`.
- O encanamento compartilhado (`env.ts`, `fixtures.ts`, `global-setup.ts`, `web-servers.ts`, `mailbox.ts`, `session-user.ts`) já mora em `src/`. Por isso `src/e2e/` era um nível a mais entre o encanamento e os specs.
- Os specs de navegador de tasks (TASKS-ADMIN-06, 07, 10, 11, 12) foram escritos em `src/tasks/`.
- A pasta de capacidade espelha `apps/admin/src/features/<capacidade>/` e `test-cases/<area>/`.
- Medido em 2026-12-07, antes e depois de mover: `bun --bun --env-file=.env.example playwright test --list` listou os mesmos 27 testes em 16 arquivos, com os mesmos nomes; só o caminho mudou. Por pasta: `src/auth/` 21 testes em 11 arquivos, `src/tasks/` 7 em 6, `src/smoke/` 3 em 3. Cada contagem por pasta inclui os 2 testes do setup e do teardown, que o projeto `chromium` puxa como dependência: 19 + 5 + 1 = 25 specs, mais os 2, somam os 27.
- `bun test` da suíte passou, incluindo `test/collect.test.ts`: 79 pass, 0 fail. O typecheck saiu com código 0.
- O `@tc96/boundaries` confere imports em `src/` em qualquer profundidade.

## Decision

Nós vamos pôr os specs Playwright de `apps/playwright` em `src/<capacidade>/`, uma pasta por capacidade, com os mesmos nomes que os apps usam (`auth`, `tasks`, `users`), mais `smoke/` para a lista curta. Não existe pasta `src/e2e/`. Os projetos de setup e teardown (`auth.setup.e2e.ts`, `auth.teardown.e2e.ts`) ficam na raiz de `src/`.

Uma pasta de capacidade pode ter seu próprio arquivo de fixtures ao lado dos specs (`src/tasks/tasks-fixtures.ts`), que estende `test` de `src/fixtures.ts` com contas por teste: `owner` com uma organização nova, `outsider` sem nenhuma, e `createTask` pela api.

O `playwright.config.ts` usa `testDir: 'src'` e mantém `testMatch: /.*\.e2e\.ts$/`. O comando de escopo é `bun --bun playwright test src/<capacidade>/`, com a barra final, porque o filtro do Playwright é uma regex sobre o caminho.

**Axis that decided it:** boundary

## Alternatives

| Alternative | Why it was discarded |
| --- | --- |
| Manter `src/e2e/<capacidade>/`, como a ADR-0012 dizia | O dono quer os specs um nível acima, ao lado do encanamento, como as pastas de feature dos apps. |
| Capacidades novas em `src/<capacidade>/` e as antigas em `src/e2e/` até serem tocadas | A suíte carregaria duas regras. O dono escolheu mover todas agora. |
| Um segundo `testDir` por capacidade no config | Não foi considerada a fundo: um `testDir: 'src'` com o match `*.e2e.ts` basta. |

## Consequences

- **Gains:** um nível a menos entre o encanamento e os specs. A pasta de capacidade é a mesma dos apps e de `test-cases/`. A lista de testes ficou idêntica após mover.
- **Costs:**
  - Mover os arquivos e corrigir os imports relativos, que sobem um nível a menos. Em projeto nascido do template, a ação é `git mv apps/playwright/src/e2e/<cap> apps/playwright/src/<cap>` para cada pasta e para os dois arquivos de setup e teardown, depois `../../fixtures` vira `../fixtures` e `../fixtures` vira `./fixtures`, `testDir: 'src'` e o caminho esperado em `test/collect.test.ts`.
  - Os caminhos mudam em `AGENTS.md`, no `TESTING.md` da raiz (novo), em `apps/playwright/README.md`, em `test-cases/**` (caminhos de prova), em `test-cases/README.md` (comandos de escopo), em `.github/agent-review/prompts/tests.md`, em `apps/playwright/test/collect.test.ts` e na skill `feature-scaffold` do tc96-claude.
  - Os specs históricos em `.specs/features/` e a entrada 3.0.0 do `CHANGELOG` continuam citando `src/e2e/`. O repositório passa a ter dois caminhos na história.
  - (proposed) Quem lê só a ADR-0012 encontra o caminho antigo; para o estado atual é preciso ler esta ADR também.
  - (proposed) Um arquivo de fixtures por capacidade é mais um lugar para olhar quando um teste depende de conta.
- **Verifiable invariants:**
  - Não existe `apps/playwright/src/e2e/`; os specs estão em `src/<capacidade>/` ou em `src/smoke/`. Teste: estático, a pasta não existe.
  - Todo `*.e2e.ts` em `src/` é coletado pelo Playwright. Teste: contrato, `bun test` em `apps/playwright/test/collect.test.ts`, sem navegador.
  - O comando `bun --bun playwright test src/<capacidade>/` lista só os arquivos daquela pasta. Teste: contrato, com `--list` e o filtro, sem navegador; não exige E2E.
  - Imports em `src/` obedecem às fronteiras em qualquer profundidade. Teste: estático, pelo `@tc96/boundaries` já existente.

## Open questions

- [GAP: a entrada e a versão no `CHANGELOG` para esta mudança — decides: repository owner]
