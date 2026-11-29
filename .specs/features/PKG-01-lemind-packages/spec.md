---
feature: pkg-01-lemind-packages
source: pedido do dono em 2026-11-24 (migrar para o template os pacotes do lemind sem domínio jurídico, e o TanStack Query no admin)
status: Draft
---

# PKG-01 · Pacotes genéricos do lemind no template

Legenda: **Fato** = lido no código do lemind (`studio-risine/lemind` @ b16fa98fe) ou do tc96-mono; **Decidido** = escolhido pelo dono na conversa de 2026-11-24.

### Resumo

O lemind nasceu deste template e acumulou pacotes técnicos que não dependem do domínio jurídico (**Fato:** nenhum deles importa `legal`, `crm` ou `finance` no `package.json`). Eles entram no template com o escopo `@tc96/`, cada um com o seu manifesto `tc96`. O admin ganha o TanStack Query, para que as escritas sigam o ciclo pedido, sucesso e falha do `useMutation`.

### Objetivos e não objetivos

- **Objetivos:**
  1. `infra`: `@tc96/helpers` (sem `cnj-number` e `sign-in-mark`), `@tc96/vocabulary`, `@tc96/resend`, `@tc96/storage`, `@tc96/ai`.
  2. `runner` e `kit` em `packages/tooling`: `@tc96/env-leak-check`, `@tc96/dev-proxy`, `@tc96/lint-rules`.
  3. `domain`: `@tc96/activity` e `@tc96/jobs`, só a parte genérica (**Decidido**), com as tabelas `activity_events` e `jobs` no `@tc96/database` como tabelas de tenant.
  4. O admin cria um `QueryClient` por router, no contexto das rotas, com a integração SSR do TanStack Router.
- **Não objetivos:**
  - Ligar os pacotes novos numa app (a api não manda e-mail pelo Resend, não grava atividade nem roda worker).
  - Migrar as escritas do admin para `useMutation`.
  - `cnj-number` (domínio jurídico) e `sign-in-mark` (o template usa o cookie de retorno no lugar da marca na URL).
  - Do jobs: `cron` (agendas da varredura de tribunais), `runs` e `source-error` (a tela de captura do lemind).

### Decisões de adaptação

- **`activity_events`** usa `tenantTable`: `organization_id` obrigatório. No lemind ele é nulo para eventos de nota, com uma política por usuário (**Fato:** `lemind/packages/infra/database/src/schemas/activity.ts`). O tipo de entidade deixa de ser enum do domínio jurídico e vira `text` em snake_case, conferido pelo contrato e por um `CHECK`.
- **`jobs`** usa `tenantTable` com uma só política. O lemind tem uma segunda política para o dono e as funções `SECURITY DEFINER` `claim_jobs` e `purge_done_jobs` (**Fato:** `lemind/packages/infra/database/drizzle/0091_jobs_functions.sql`), que o verificador de isolamento do template recusa (exatamente uma política permissiva). `claim` e `purgeDone` visitam cada organização no seu `withOrganization`.
- **A deduplicação de jobs é por organização** (`organization_id, dedupe_key`). Com RLS, uma chave global conflitaria com um job de outra organização que o `enqueue` não consegue ler.
- **As funções de jobs recebem `{ organizationId, id }`** e filtram pelos dois: a RLS é a segunda linha, como no resto do template.
- **`@tc96/lint-rules`** traz o `oxlint` como devDependency: no lemind ele vinha com o Vite+, que o template proíbe (B12). Nenhuma configuração carrega o plugin enquanto o Bun não tem `bun lint`.

### Critérios de aceite

- **AC-1** Cada pacote novo passa no próprio `typecheck` e `test`.
- **AC-2** `bun run test:tooling` passa com os manifestos novos na tabela do TPL-01.
- **AC-3** `findTenantIsolationViolations` não acusa nada em `activity_events` nem em `jobs`.
- **AC-4** Como `tc96_app`, uma escrita de atividade ou de job para outra organização é recusada, e `claim` pega jobs de todas as organizações sem dois claimers no mesmo job.
- **AC-5** `getRouter()` dá um `QueryClient` próprio a cada router.
- **AC-6** `bun run check` verde.

### Lacunas

- `claim` começa sempre pela organização de menor id: uma fila cheia passa na frente das outras. `[GAP: quando trocar por função SECURITY DEFINER — decide: dono]`
