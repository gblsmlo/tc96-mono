---
source: .specs/features/PKG-01-lemind-packages/spec.md
criteria: AC-1, AC-2, AC-3, AC-4, AC-5, AC-6
status: Draft
---

# PKG-01 · Tarefas

- [x] T1 [AC-1] Copiar `helpers`, `vocabulary`, `resend`, `storage` e `ai` para `packages/infra/*` com o escopo `@tc96/` e o manifesto `infra`
  - Done when: cada pacote passa no `typecheck` e no `test`.
- [x] T2 [AC-1] Copiar `env-leak-check`, `dev-proxy` e `lint-rules` para `packages/tooling/*`, com as variáveis e portas do template
  - Done when: cada pacote passa no `typecheck` e no `test`.
- [x] T3 [AC-2] Pôr `@opentelemetry/api` e `@opentelemetry/sdk-trace` no catálogo, registrar os manifestos na tabela do TPL-01 e regenerar o `[lint]`
  - Done when: `bun run test:tooling` passa.
- [x] T4 [AC-3] Declarar `activity_events` e `jobs` com `tenantTable`, gerar a migration e a de `FORCE ROW LEVEL SECURITY`
  - Done when: `test/tenancy.test.ts` do `@tc96/database` passa.
- [x] T5 [AC-1, AC-4] Escrever `@tc96/activity` (contrato, `diffFields`, repositório) e `@tc96/jobs` (contrato e fila), com testes como `tc96_app`
  - Done when: os testes dos dois pacotes passam.
- [x] T6 [AC-5] Instalar `@tanstack/react-query` e `@tanstack/react-router-ssr-query` no admin e pôr o `QueryClient` no contexto do router
  - Done when: `apps/admin/test/router.test.ts` passa.
- [x] T7 [AC-6] Atualizar `AGENTS.md`, `CHANGELOG.md` e `.tc96-template.json`
  - Done when: `bun run check` verde.
