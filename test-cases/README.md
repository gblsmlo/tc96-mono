# Casos de teste

O que precisa ser verdade, por capacidade: área → feature → cenário. Cada cenário tem um ID estável (`<AREA>-<FEATURE>-NN`), a origem (o critério de aceitação), o tipo, a camada, a prioridade, as tags e a prova (o teste que falha se o cenário for falso). Uma prova vazia é uma lacuna e aparece em `## Lacunas` do arquivo. Um ID nunca é renumerado nem reusado: um cenário removido vai para `## Aposentados`.

Onde mora cada teste e por quê está em [`docs/TESTING.md`](../docs/TESTING.md). Este diretório não roda nada: ele diz o que cada teste prova.

```
test-cases/
  authentication/
    admin-session.md      AUTH-SESSION: a guarda das rotas privadas do admin
    return-to.md          AUTH-RETURN: a página pedida, guardada e devolvida depois do login
    sign-in.md            AUTH-SIGNIN: entrar pela web
    sign-up.md            AUTH-SIGNUP: criar conta
    email-verification.md AUTH-VERIFY: verificar o e-mail
    forgot-password.md    AUTH-FORGOT: pedir o link de redefinição
    reset-password.md     AUTH-RESET: definir a senha nova com o link
    invitation.md         AUTH-INVITE: convite para uma organização
    abuse.md              AUTH-ABUSE: limite de tentativas, token fora da telemetria, e-mail em produção
  authorization/
    admin-permissions.md  AUTHZ-DENY: o 403 como estado da tela, nunca como redirect
  navigation/
    route-errors.md       NAV-ERROR: o error boundary das rotas e o não encontrado
```

## As camadas

A regra é a camada mais baixa que consegue provar o cenário. Uma regra sobre dados vai para integração, e só o que precisa de um navegador de verdade (foco, navegação, sessão entre apps) vai para e2e.

| Camada | O que prova | Onde mora | Sem |
| --- | --- | --- | --- |
| `unit` | Uma função pura: a guarda (`requireSession`), a leitura do 403 (`forbiddenFrom`), o cookie (`readReturnTo`), a regra do destino (`absoluteReturnTo`) | `apps/admin/test/*.test.ts`, importando o módulo da feature | rede, banco, DOM |
| `integration` | Uma peça com o vizinho dela trocado por um dublê, ou montada de verdade: a server function com um `fetch` falso, a página renderizada num router, a rota da api sobre PGlite | `apps/admin/test/*.test.ts(x)` (HTML com `renderToStaticMarkup`, o admin não tem preload de DOM); `apps/api/test/*.test.ts` | navegador |
| `e2e` | A jornada no navegador, com os três apps e o banco `tc96_e2e` | `apps/playwright/src/e2e/<capacidade>/*.e2e.ts` | dublês |

- A camada `integration` do admin não clica: um handler de evento (o "Tentar de novo", o "Sair", a caixa de concluir) só é provado em e2e, ou depois que o admin ganhar o preload de DOM. Os cenários assim estão marcados como lacuna.
- O guard do router não é a segurança: a autorização de verdade é da api. Cada regra de permissão tem um cenário na api (`integration`, `security`) além do cenário da tela.

## Tags

- `smoke`: a lista curta, no máximo dez cenários `critical`, que prova que o admin abre, exige sessão e separa as organizações. No Playwright é `{ tag: '@smoke' }`.
- `regression`: a área inteira. É montada pela pasta, sem tag por caso.
- `security`: isolamento, escalada de papel, redirect aberto, cache de sessão.

## Rodar só o que mudou

Cada comando roda uma camada de um escopo. Escopo = um workspace e, dentro dele, um arquivo ou uma pasta.

| Camada | Comando, da raiz do workspace | Escopo inteiro |
| --- | --- | --- |
| `unit` e `integration` do admin | `bun test ./test/session.test.ts` (um arquivo) | `bun run --filter '@tc96/admin' test` |
| `integration` da api | `bun test ./test/users.test.ts` | `bun run --filter '@tc96/api' test` |
| `e2e` de uma capacidade | `bun run test:e2e:scope auth` (da raiz; imprime os indicadores) ou `bun --bun playwright test src/e2e/auth/` (em `apps/playwright`) | `bun run test:e2e` |
| `e2e` por tag | `bun --bun playwright test --grep @smoke` | |
| Listar sem rodar | `bun --bun playwright test --list src/e2e/auth/` | |

O que foi medido no Bun 1.4.5, e por que os comandos acima têm essa forma:

- **O filtro do `bun test` casa por substring.** Em `apps/admin`, `bun test session` rodou 2 arquivos (`session.test.ts` e `session-account.test.tsx`); `bun test ./test/session.test.ts` rodou 1. Passe o caminho com `./`, nunca um pedaço do nome.
- **Um filtro sem arquivo não roda nada.** `bun test ./test/nope/` respondeu `Test filter "./test/nope/" had no matches`. Não chame `bun test` sem filtro achando que ele roda pouco: sem filtro, ele roda o workspace inteiro.
- **O filtro do Playwright é uma regex sobre o caminho.** Termine a pasta com `/`: `src/e2e/auth/` listou 21 testes em 11 arquivos (o projeto `setup` entra junto), e a suíte inteira tem 22 em 12. Liste com `--list` antes de rodar.
- **O e2e precisa do `.env` da suíte** (`apps/playwright/.env`, a partir do `.env.example`). Sem ele, o `playwright.config.ts` para em `Invalid environment: E2E_DATABASE_URL, E2E_OWNER_URL, E2E_BETTER_AUTH_SECRET`. Para só listar, `bun --bun --env-file=.env.example playwright test --list` basta.
- Um teste local por vez, no máximo dois workers. A suíte e2e usa um worker só, porque os specs dividem o banco e a sessão salva.
- Um escopo nunca substitui o gate: o PR diz o que rodou, com as contagens, e que o `bun run check` completo é do CI. O e2e roda no CI só sob demanda (`.github/workflows/e2e.yml`).
