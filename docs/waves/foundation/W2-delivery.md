# W2: Nota de entrega

Spec: [`W2-shared-session.md`](W2-shared-session.md). Critérios: R1 a R4 e R16 a R20 da issue #136. Cenários: [`session.md`](../../../test-cases/authentication/session.md), [`admin-session.md`](../../../test-cases/authentication/admin-session.md) e [`return-to.md`](../../../test-cases/authentication/return-to.md).

## 1. Critérios

| ID | Onde | Como foi conferido |
| --- | --- | --- |
| W2-AC1 (R1) | `packages/auth/config/src/create-auth.ts:50` (`SESSION_POLICY`), `:134` | `apps/api/test/session.test.ts:89`, `:103`, `:126` (AUTH-SESS-01 a 07, 10, 11); `apps/api/test/auth-options.test.ts:45`, `:49` (06, 07) |
| W2-AC2 (R2) | `packages/auth/config/src/create-auth.ts:50`; `packages/auth/api/src/auth-plugin.ts:38-43`; `packages/auth/actions/src/fetch-session-user.ts:25-26`; `apps/admin/src/features/auth/functions/auth.server.ts:63-68`, `:90`; `apps/admin/src/features/core/api/api-client.ts:25-45` | `apps/api/test/session.test.ts:134`, `:145`, `:162` (AUTH-SESS-08 a 11); `packages/auth/api/test/auth-plugin.test.ts:178`, `:187`, `packages/auth/actions/test/fetch-session-user.test.ts:47`, `apps/admin/test/auth-request.test.ts:94`, `:104`, `:114`, `apps/admin/test/api-client.test.ts:87`, `:98`, `apps/admin/test/tasks.test.ts:100` (AUTH-SESS-20) |
| W2-AC3 (R3, R4) | `apps/api/src/features/me/index.ts:17-21`; Better Auth `POST /api/auth/sign-out` por `packages/auth/api/src/auth-plugin.ts` | `apps/api/test/session.test.ts:174`, `:185`, `:192`, `:196` (AUTH-SESS-12 a 16); `:208`, `:217` (AUTH-SESS-17 a 19) |
| W2-AC4 (R16, R17) | A sessão é o cookie do api, do host em local e no domínio pai em produção; `apps/admin/src/features/auth/lib/require-session.ts:15-17`; `apps/admin/src/features/auth/lib/return-to.server.ts:43-44` | `apps/playwright/src/auth/shared-session.e2e.ts:35` (AUTH-SESSION-13), `:102` (AUTH-RETURN-12); `apps/admin/test/auth-request.test.ts:36` (AUTH-RETURN-13); as provas que já existiam de AUTH-SESSION-01, 03 e AUTH-RETURN-01, 02, 05, 09, 11 |
| W2-AC5 (R19, R20) | `apps/web/src/features/auth/components/sign-out-button.tsx:12-38`; `apps/web/src/layouts/app-layout.astro:25-32`; `apps/web/src/pages/tasks/index.astro:9`, `detail.astro:9`; o "Sair" do admin já existia | `apps/web/test/sign-out-button.test.tsx:31`, `:39` e `apps/playwright/src/auth/shared-session.e2e.ts:55` (AUTH-SESSION-16, 17); `shared-session.e2e.ts:77` (AUTH-SESSION-18); `apps/playwright/src/auth/sign-out.e2e.ts:28` (AUTH-SESSION-10, 15) |
| W2-AC6 (R18) | `apps/admin/src/features/auth/lib/require-session.ts:16`: só exige um usuário | `apps/admin/test/session.test.ts:82` e `apps/playwright/src/auth/shared-session.e2e.ts:35` (AUTH-SESSION-14); AUTH-VERIFY-03 já provado em `sign-up.e2e.ts` |

Cada teste novo foi visto falhar com a regra quebrada no código e passar depois de restaurado:

| Quebra | Falharam |
| --- | --- |
| `expiresIn` de 7 dias | 6 de 12 em `apps/api/test/session.test.ts` (cookie, https, linha, as três da renovação) |
| `updateAge` de 14 dias | "a read a minute short of 15 days…" (api e `auth-plugin.test.ts`) |
| `updateAge` de 16 dias | "a read 15 days and a minute later…" |
| `SameSite=Strict` | as duas de atributos e a do cookie renovado |
| `authPlugin` sem repassar o `Set-Cookie` | "a read 15 days and a minute later…", "…unread for more than 30 days…" (api) e "a read 15 days and a minute after sign-in…" (`auth-plugin.test.ts`) |
| sign-out que não chama o Better Auth | as duas de `POST /api/auth/sign-out` |
| `GET /me` sem `auth: true` | 8 de 12 (as de `GET /me`, a renovação, o 401 depois do sign-out) |
| `GET /me` com um campo a mais | "with a session, answers 200 with the id, name and email…" |
| `fetchSessionUser` sem chamar `onSetCookie` | as duas de `onSetCookie` (200 e 401) |
| `sessionOfRequest` sem `onSetCookie` | as duas de "sessionOfRequest: the api's session cookie" |
| `readReturnTo` sem `safeRedirect` | "a kept page on another host answers null…" |
| `requireSession` exigindo `role` | "a user with no role and no organization enters…" e AUTH-SESSION-02 |
| `SignOutButton` sem chamar `signOut` / sem ir a `/sign-in` | 2 de 2 / 1 de 2 em `sign-out-button.test.tsx` |

As jornadas de navegador novas também foram quebradas: ver seção 2.

## 2. Comandos rodados

Bun 1.4.6 na máquina (o `package.json` fixa `bun@1.4.5`).

`bun install --frozen-lockfile` (7,3 s):

```
531 packages installed [7.34s]
```

Testes de escopo, durante o trabalho:

```
cd packages/auth/api && bun test ./test/auth-plugin.test.ts
 14 pass
 0 fail
Ran 14 tests across 1 file. [4.49s]

cd apps/api && bun test ./test/session.test.ts
 12 pass
 0 fail
Ran 12 tests across 1 file. [4.36s]

bun run --filter "@tc96/auth-config" test
@tc96/auth-config test:  46 pass
@tc96/auth-config test:  0 fail
@tc96/auth-config test: Ran 46 tests across 7 files. [23.80s]

bun run --filter "@tc96/auth-api" test
@tc96/auth-api test:  31 pass
@tc96/auth-api test:  0 fail
@tc96/auth-api test: Ran 31 tests across 4 files. [8.60s]

bun run --filter "@tc96/auth-actions" test
@tc96/auth-actions test:  115 pass
@tc96/auth-actions test:  0 fail
@tc96/auth-actions test: Ran 115 tests across 17 files. [81.00ms]

bun run --filter "@tc96/admin" test
@tc96/admin test:  116 pass
@tc96/admin test:  0 fail
@tc96/admin test: Ran 116 tests across 19 files. [6.90s]

bun run --filter @tc96/web test
@tc96/web test:  111 pass
@tc96/web test:  0 fail
@tc96/web test: Ran 111 tests across 12 files. [1391.00ms]
```

`bun run --filter "@tc96/api" test` (1 min 40 s, 13 arquivos, 143 testes, 142 passaram, 1 falhou, 0 pulados), com a máquina em carga 43 por outras sessões:

```
@tc96/api test: (fail) the origin check, outside NODE_ENV=test > a sign-out through the admin proxy (Origin: ADMIN_URL) answers 200 with ADMIN_URL set, and 403 without [66045.54ms]
@tc96/api test:  142 pass
@tc96/api test:  1 fail
```

O teste sobe três processos com PGlite e tem 60 s de limite. Sozinho, logo depois (9,7 s, 1 arquivo, 8 testes, 8 passaram):

```
cd apps/api && bun test ./test/auth-options.test.ts
 8 pass
 0 fail
Ran 8 tests across 1 file. [9.68s]
```

`bun run check` (2 min 7 s; format, lint, typecheck, test e test:tooling; 0 falhas, 0 pulados):

```
$ bun fmt --check
All 955 files are formatted.
$ oxlint && knip
[...] (só avisos que já existiam em main)
$ bun run --parallel --filter '*' typecheck
[...]
$ bun run --filter '*' --filter '!./packages/tooling/*' test
[...]
@tc96/test-kit test: Exited with code 0

real	2m7.290s
EXIT=0
```

`bun run agent-docs:check`:

```
@tc96/agent-docs check: overlap12_total	0
@tc96/agent-docs check: Exited with code 0
```

Postgres: o contêiner `tc96-mono-db-1` (porta 5432), parado ao fim. O `apps/playwright/.env` foi criado pelo dono (o agente não pode criar `.env`).

`bun run test:e2e -- src/auth/shared-session.e2e.ts` (47 s, 1 arquivo mais setup e teardown, 6 testes, 6 passaram, 0 falharam, 0 pulados):

```
  ✓  2 [chromium] › src/auth/shared-session.e2e.ts:35:1 › signed in on the web, an admin page opens with no sign-in, for a user with no role or organization @auth (7.2s)
  ✓  3 [chromium] › src/auth/shared-session.e2e.ts:55:1 › "Sair" on the web ends the session, and the admin goes back to sign-in @auth (6.6s)
  ✓  4 [chromium] › src/auth/shared-session.e2e.ts:77:1 › "Sair" in the admin ends the session of the web too @auth (6.9s)
  ✓  5 [chromium] › src/auth/shared-session.e2e.ts:102:1 › a kept page on another host is never opened: the sign-in leads to the admin home @auth (3.1s)
  6 passed (47.0s)
```

Cada jornada nova com a regra quebrada (`-g` no teste, restaurado depois):

| Quebra | Resultado |
| --- | --- |
| "Sair" da web sem chamar `signOut` | `✘ […] shared-session.e2e.ts:55:1 › "Sair" on the web ends the session, and the admin goes back to sign-in` |
| `requireSession` exigindo `role` (com `--no-deps`: a quebra também derruba o setup) | `✘ […] shared-session.e2e.ts:35:1 › signed in on the web, an admin page opens with no sign-in, […]` com `Error: expect(received).toMatch(expected)` |
| "Sair" do admin sem chamar o api | `✘ […] shared-session.e2e.ts:77:1 › "Sair" in the admin ends the session of the web too` com `Error: expect(locator).toContainText(expected) failed` |
| `readReturnTo` sem `safeRedirect` | `✘ […] shared-session.e2e.ts:102:1 › a kept page on another host is never opened: […]` |

`bun run test:e2e` (2 min 13 s, 20 arquivos, 35 testes, 35 passaram, 0 falharam, 0 pulados):

```
[...]
  ✓  13 [chromium] › src/auth/shared-session.e2e.ts:35:1 › signed in on the web, an admin page opens with no sign-in, for a user with no role or organization @auth (5.9s)
  ✓  14 [chromium] › src/auth/shared-session.e2e.ts:55:1 › "Sair" on the web ends the session, and the admin goes back to sign-in @auth (6.5s)
  ✓  15 [chromium] › src/auth/shared-session.e2e.ts:77:1 › "Sair" in the admin ends the session of the web too @auth (8.0s)
  ✓  16 [chromium] › src/auth/shared-session.e2e.ts:102:1 › a kept page on another host is never opened: the sign-in leads to the admin home @auth (3.0s)
[...]
  35 passed (2.2m)
```

`bun run test:e2e -- src/auth/ --repeat-each 3` (4 min 42 s, 12 arquivos, 71 testes: 23 de auth três vezes mais setup e teardown, 71 passaram, 0 falharam, 0 pulados, nenhum flaky):

```
[...]
  71 passed (4.7m)
```

## 3. Dependências adicionadas

Nenhuma.

## 4. Desvios

- O teste de aceitação da api é `apps/api/test/session.test.ts`, não `session.acceptance.test.ts` como o plano da #137 sugeria: o repositório nomeia o arquivo pelo alvo e não usa o sufixo `acceptance` (`docs/guidelines/testing.md`, seção 5).
- O rótulo "Sair" da web está em `apps/web/src/config/vocabulary.ts`, não num `vocabulary.ts` da feature: a regra da web é "Words live in `src/config/vocabulary.ts`" (`apps/web/AGENTS.md`).
- Os testes de admin da #157 (`admin-session.acceptance.test.ts`, `return-to.acceptance.test.ts`) viraram casos nos arquivos que já existiam (`apps/admin/test/session.test.ts`, `auth-request.test.ts`), pela mesma regra de um alvo por arquivo.
- Os textos de AUTH-SESS-01 a 20, AUTH-SESSION-13 a 18 e AUTH-RETURN-12 e 13 não estavam escritos em lugar nenhum do repositório (a issue só cita os IDs; o `.specs/136` não existe). Eles foram escritos a partir do "Done when" de cada regra.
- `create-auth.ts` e `auth-plugin.ts` perderam os IDs de regra nos comentários (`AUTHZ-01`, `AUTH-03`), como o `AGENTS.md` pede ao tocar o arquivo.

## 5. Itens abertos

- AUTH-SESS-20 não tem prova no navegador (mover o relógio dos três processos); está em `## Lacunas` de `session.md`.
- O botão "Sair" da web aparece também quando a página de tasks mostra "sem sessão".
- `apps/api/test/auth-options.test.ts` (o processo com `NODE_ENV=development`) passa de 60 s com a máquina carregada.
- O agente não pode criar `apps/playwright/.env` (regra de negação): num worktree novo, o dono cria o arquivo antes do e2e.

## 6. O que um projeto perde

Um projeto nascido antes desta wave:

- tem sessões de 7 dias renovadas a cada dia (o padrão do Better Auth): falta `session: { expiresIn: 30 dias, updateAge: 15 dias }` em `createAuth` (`packages/auth/config/src/create-auth.ts`);
- perde o cookie renovado nas rotas do api: o `authPlugin` lia a sessão sem `returnHeaders` e descartava o `Set-Cookie` (`packages/auth/api/src/auth-plugin.ts`);
- perde o cookie renovado no admin: falta `onSetCookie` em `fetchSessionUser` (`packages/auth/actions/src/fetch-session-user.ts`), o repasse em `sessionOfRequest` e o `appendResponseHeader` no lugar de `setResponseHeader('set-cookie')` (`apps/admin/src/features/auth/functions/auth.server.ts`), e o repasse do client de dados (`visitorFetcher` em `apps/admin/src/features/core/api/api-client.ts`);
- não tem "Sair" na web: faltam `SignOutButton`, o slot `account` do `app-layout.astro`, as duas páginas de tasks montando o botão e `vocabulary.auth.signOut`;
- não tem os testes e cenários: `apps/api/test/session.test.ts`, `apps/web/test/sign-out-button.test.tsx`, `apps/playwright/src/auth/shared-session.e2e.ts`, os casos novos em `auth-plugin.test.ts`, `fetch-session-user.test.ts`, `apps/admin/test/session.test.ts`, `auth-request.test.ts`, `api-client.test.ts` e `tasks.test.ts`, e `test-cases/authentication/session.md` com as linhas novas de `admin-session.md` e `return-to.md`.

Fora desta wave e intocados: cadastro, limite de sign-in e redefinição de senha (W3, R5 a R15), CORS e a checagem de `Origin` (W4, R21 e R22), permissão por rota (W8).

## Resposta do implementador

Auditoria: [`W2-audit-1.md`](../../audits/W2-audit-1.md), rodada 1, veredito FAIL sobre `b779c43`. Correção nos commits `2073b6c` e `58b6c37`.

### Achado 1 (Major): as chamadas de dados do admin descartavam o cookie renovado

Concordo. A nota tratava o caso como item aberto; a spec o põe em escopo ("pelo admin").

- Reprodução, antes da correção: `apps/admin/test/tasks.test.ts:100` faz o passo do auditor por uma server function real (`listTasks` dentro de uma requisição do Start, o api respondendo `200` com o `Set-Cookie` renovado) e confere o `Set-Cookie` da resposta ao navegador. Rodado contra `b779c43`:

  ```
  (fail) the renewed session cookie > a tasks read that renews the session on the api hands the new cookie to the browser
  ```

- Correção: `apps/admin/src/features/core/api/api-client.ts:25-45`. Quando o client usa o cookie da requisição em curso (o caso de toda server function de tasks e users), o `visitorFetcher` passa todo `Set-Cookie` da resposta do api, em qualquer status, para a resposta ao navegador com `appendResponseHeader`. Um cookie passado à mão não é o do visitante e nada é repassado.
- Um segundo defeito no mesmo caminho, achado pelo teste de `auth-request.test.ts:114`: numa página renderizada no servidor, a guarda e a home respondem juntas, e a home usava `setResponseHeader('set-cookie', …)` para apagar o cookie de retorno, o que jogava fora o cookie renovado que a guarda tinha passado. As três funções de `apps/admin/src/features/auth/functions/auth.server.ts` (`:68`, `:76`, `:90`) agora usam `appendResponseHeader`, que o Start mescla por nome de cookie.
- Provas novas, cada uma vista falhar com a regra quebrada e passar depois de restaurada:

  | Quebra | Falharam |
  | --- | --- |
  | `visitorFetcher` sem `appendResponseHeader` | `apps/admin/test/api-client.test.ts:87` ("…with any answer, a refusal included"), `:98` ("keeps every cookie when one request calls the api more than once"), `apps/admin/test/tasks.test.ts:100` |
  | `takeReturnTo` com `setResponseHeader('set-cookie', …)` | `apps/admin/test/auth-request.test.ts:114` ("the renewed session cookie survives the home dropping the return-to cookie") |

- As server functions de users passam pelo mesmo `createApiClient()` sem argumento (`apps/admin/src/features/users/functions/users.server.ts:6`, `:18`, `:30`), então a prova do client cobre as duas features; o teste por feature ficou só em tasks.

### Achado 2 (Minor): a lacuna de AUTH-SESS-20 estava errada

Concordo. `test-cases/authentication/session.md`: a linha de AUTH-SESS-20 passa a dizer "toda chamada do admin ao api (a guarda, a home e as server functions de dados)", com as provas novas, e a lacuna nomeia os dois caminhos do admin até o api (`fetchSessionUser` e `createApiClient`), os dois repassando o `Set-Cookie`.

### Comandos desta rodada

Com `TMPDIR=/home/gabs/.cache/w2-tmp` (o `/tmp` estava em 78%).

`bun run --filter @tc96/admin test` (5,6 s):

```
@tc96/admin test:  123 pass
@tc96/admin test:  0 fail
@tc96/admin test: Ran 123 tests across 19 files. [5.60s]
```

`bun run check` (1 min 55 s, `EXIT=0`, 1318 testes em 154 arquivos, 0 falhas, 0 pulados):

```
All 955 files are formatted.
[...]
EXIT=0
```

`bun run test:e2e` (2 min 19 s, `EXIT=0`, 20 arquivos), com `tc96-mono-db-1` ligado só durante a rodada:

```
@tc96/playwright e2e:   35 passed (2.3m)
```

### Observações da auditoria que ficam como estão

- A renovação a 15 dias exatos (`<=` do Better Auth) contra o "mais de 15 dias" da R2: a diferença é de um instante, sem efeito para o usuário; não mudei.
- O status `Draft` da spec, os `export { X } from` antigos do barrel da web e os READMEs em inglês dos pacotes de auth já existiam antes da wave e ficam fora de escopo.
- A W5 com Postgres real e a role `tc96_api`: o e2e acima roda na `main` desta branch, que ainda não tem a W5; não conferido.
