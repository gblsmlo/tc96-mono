# W3: Nota de entrega

Spec: [`W3-register-sign-in-reset.md`](W3-register-sign-in-reset.md). Critérios: R5 a R15 da issue #136. Cenários: [`sign-up.md`](../../../test-cases/authentication/sign-up.md), [`email-verification.md`](../../../test-cases/authentication/email-verification.md), [`sign-in.md`](../../../test-cases/authentication/sign-in.md), [`forgot-password.md`](../../../test-cases/authentication/forgot-password.md), [`reset-password.md`](../../../test-cases/authentication/reset-password.md) e [`return-to.md`](../../../test-cases/authentication/return-to.md).

A branch saiu de `wave/w2-shared-session` (W2, pull request #177, ainda não mergeado), e `origin/main` (`63c6097`, W1 e W5) foi mergeado nela no início. Depois da auditoria da W2, `origin/wave/w2-shared-session` (`b33eda7`, com `2073b6c`, `58b6c37` e `b33eda7`) foi mergeado de novo (`e1e9b7e`), sem conflito.

## 1. Critérios

| ID | Onde | Como foi conferido |
| --- | --- | --- |
| W3-AC1 (R5, R6) | `packages/auth/schemas/src/validators/credentials.ts:13` (`normalizeEmail`); `packages/auth/config/src/email-normalization.ts:4-15`, aplicado no `hooks.before` de `packages/auth/config/src/create-auth.ts:180-186`; a verificação já existia (`create-auth.ts:166`) | `apps/api/test/sign-up.test.ts:56`, `:61`, `:75`, `:85` (AUTH-SIGNUP-15, 19, 21 a 24), `:92` (AUTH-SIGNUP-18), `:100` (AUTH-VERIFY-09); `apps/api/test/sign-in.test.ts:74` (AUTH-VERIFY-10); `apps/web/test/auth-pages.test.tsx` (AUTH-SIGNUP-25); as provas que já existiam de AUTH-SIGNUP-01 a 03, 06, 07 e AUTH-VERIFY-03 |
| W3-AC2 (R7) | O Better Auth com `requireEmailVerification` responde igual a um e-mail novo e a um já cadastrado; a normalização faz a grafia em maiúsculas cair na mesma conta | `apps/api/test/sign-up.test.ts:67` (AUTH-SIGNUP-20), `:117` (16), `:126` (17), `:137` (26 a 28); `apps/web/test/auth-pages.test.tsx` (AUTH-SIGNUP-29); `packages/auth/actions/test/auth-messages.test.ts` (30); AUTH-SIGNUP-08 e 13 já existiam |
| W3-AC3 (R8, R9) | Better Auth `POST /api/auth/sign-in/email`, com o e-mail normalizado (`create-auth.ts:180-186`) | `apps/api/test/sign-in.test.ts:55` (AUTH-SIGNIN-13), `:67` (14 a 16), `:84` (18, 19), `:96` (31); `packages/auth/schemas/test/validators.test.ts` (17); AUTH-SIGNIN-25 em `packages/auth/config/test/sign-in-limit.test.ts:145` |
| W3-AC4 (R10) | Sem mudança: a página guardada no cookie do admin (W2 e antes) | No navegador: `apps/playwright/src/auth/admin-guard.e2e.ts:40` (AUTH-RETURN-01), `apps/playwright/src/auth/sign-in.e2e.ts:31` (AUTH-SIGNIN-01); `apps/admin/test/leave-for-home.test.ts:18` (AUTH-RETURN-10). Os dois specs passaram na suíte completa e nas 3 repetições (seção 2) |
| W3-AC5 (R11) | `packages/auth/config/src/sign-in-limit.ts:16-67` (o limite, a janela, o que conta); `create-auth.ts:151`, `:180-190` (os hooks); a tabela `packages/infra/database/src/schemas/auth.ts:122` e a migration `packages/infra/database/drizzle/0008_sign_in_attempts.sql`; o store `packages/infra/database/src/stores/auth.ts:15`; a api passa o store em `apps/api/src/auth-options.ts:118`; as mensagens em `packages/auth/actions/src/auth-messages.ts:26`, `:29` | `packages/auth/config/test/sign-in-limit.test.ts:76` (AUTH-SIGNIN-20), `:90` (21), `:104` (23), `:118` (24), `:132` (26), `:145` (25), `:158` (27), `:174` (28), `:188` (29), `:206`; `apps/api/test/sign-in.test.ts:104` (20, pela api); `apps/api/test/compose-auth.test.ts:158` e `packages/infra/database/test/stores/auth.test.ts:27`, `:39`, `:57`, `:78` (22, com o banco); `apps/web/test/auth-pages.test.tsx` e `packages/auth/actions/test/auth-messages.test.ts` (30) |
| W3-AC6 (R12, R13) | `packages/auth/config/src/password-reset.ts:4` (30 minutos), `:18-28` (apaga os links anteriores do usuário), ligados em `create-auth.ts:169` e `:194` | `apps/api/test/password-reset.test.ts:70` (AUTH-FORGOT-09), `:81` (10), `:89` (11), `:95` (12), `:106` (AUTH-RESET-12), `:113` (13), `:123` (14, 15), `:137` (03), `:147` (17); `packages/auth/config/test/email.test.ts` (o link de 30 minutos, os dois links, o link de outro usuário); AUTH-FORGOT-02 já existia |
| W3-AC7 (R14, R15) | `create-auth.ts:170` (`revokeSessionsOnPasswordReset`, que já existia); a redefinição não abre sessão (Better Auth); a página vai para `/sign-in` (já existia) | `apps/api/test/password-reset.test.ts:167` (AUTH-RESET-21, 22, 01, 02), `:180` (24), `:188` (16, 18), `:198` (19, 20); `packages/auth/config/test/email.test.ts` (21); `apps/web/test/auth-pages.test.tsx` (23); AUTH-RESET-04 e 10 já existiam |
| W3-AC8 | `packages/infra/database/drizzle/0008_sign_in_attempts.sql` (gerada por `db:generate`) | `bun run db:migrate` num banco novo e num banco com as migrations de `main` (0000 a 0007), seção 2 |

Cada teste novo foi visto falhar com a regra quebrada no código e passar depois de restaurado (`git checkout` do arquivo quebrado):

| Quebra | Falharam |
| --- | --- |
| `normalizeEmail` sem `trim` nem `toLowerCase` | `normalizeEmail > drops the spaces…` (1 de 30 em `validators.test.ts`) |
| `bodyWithNormalizedEmail` que nunca reescreve o corpo | 6 de 38 em `sign-up`, `sign-in` e `password-reset` da api (as grafias com espaço, o link do e-mail com maiúsculas, a 6ª tentativa, o pedido de reset com maiúsculas) |
| limite de 6 falhas | 7 de 10 em `sign-in-limit.test.ts` |
| limite de 4 falhas | 8 de 10 em `sign-in-limit.test.ts` (incluindo "after 4 failures…" e "another email…") |
| janela de 16 minutos | "a failure stops counting 15 minutes after it…" e "the refused attempts are not counted either…" |
| toda recusa conta, não só o 401 | "only a 401 counts…" |
| a tentativa recusada (429) gravada como falha | "the refused attempts are not counted either…" e "receives the normalized email…" |
| nenhuma falha gravada | "after 5 failures, the sixth attempt gets 429…" (api) |
| `composeAuth` sem o store do banco | "are kept in the database: the sixth attempt is refused by a new composeAuth…" |
| store que conta todos os e-mails | "counts only the failures of the email since the date given…" |
| store que não apaga as linhas antigas | "a failure forgets every row before the date given…" e "a count is one select…" |
| link de redefinição de 1 hora (o padrão) | "is refused with 400 INVALID_TOKEN one second after its 30 minutes…" e "opened in the browser after it expired or was replaced…" |
| links anteriores mantidos | "of two links, the earlier is refused…" |
| `revokeSessionsOnPasswordReset: false` | "the new password signs in, the old one fails, every earlier session answers 401…" |
| cadastro sem `requireEmailVerification` | 5 de 23 em `sign-up` e `sign-in` da api (a mesma resposta para o e-mail já cadastrado, nenhuma sessão no cadastro, o 403 antes do link) |
| senha de 9 a 128 / de 8 a 127 (`minPasswordLength: 9`, `maxPasswordLength: 127`) | "a password of 8 characters is accepted" e "a password of 128 characters is accepted" |
| sem mensagem pt-BR de `TOO_MANY_ATTEMPTS` | "the sixth attempt after five failures (429 TOO_MANY_ATTEMPTS) shows the pt-BR message…" (web) |
| sem mensagem pt-BR de `FORBIDDEN_ORIGIN` | as duas de `auth-messages.test.ts` que citam o código |

A primeira versão de "the refused attempts are not counted either…" fazia uma tentativa recusada só, e a quebra "toda recusa conta" não a derrubava; a versão entregue faz cinco. Uma quebra que abrisse uma sessão na redefinição precisaria de um hook que o Better Auth não tem; a regra fica provada pela asserção `sessionCookie(res)` vazio em `password-reset.test.ts:167`, sem quebra registrada.

## 2. Comandos rodados

Bun 1.4.6 na máquina (o `package.json` fixa `bun@1.4.5`). O `/tmp` da máquina estava quase cheio (cota de 5,4 GB, 4,8 GB de outra sessão): os testes rodaram com `TMPDIR` em `/home`.

`bun install --frozen-lockfile` (2,2 s):

```
531 packages installed [2.24s]
```

Testes de escopo, durante o trabalho (um arquivo por vez):

```
cd packages/auth/schemas && bun test
 74 pass
 0 fail
Ran 74 tests across 7 files. [256.00ms]

cd packages/infra/database && bun test ./test/stores/auth.test.ts ./test/tenancy.test.ts ./test/drift.test.ts
 29 pass
 0 fail
Ran 29 tests across 3 files. [6.67s]

cd packages/auth/config && bun test ./test/sign-in-limit.test.ts
 10 pass
 0 fail

cd packages/auth/config && bun test ./test/email.test.ts
 15 pass
 0 fail

cd apps/api && bun test ./test/sign-up.test.ts
 15 pass
 0 fail

cd apps/api && bun test ./test/sign-in.test.ts
 8 pass
 0 fail

cd apps/api && bun test ./test/password-reset.test.ts
 15 pass
 0 fail

cd apps/api && bun test ./test/compose-auth.test.ts
 12 pass
 0 fail

cd packages/auth/actions && bun test
 117 pass
 0 fail

cd apps/web && bun test ./test/auth-pages.test.tsx
 18 pass
 0 fail
```

W3-AC8, num contêiner descartável `postgres:17-alpine` na porta 55433 (nem o `tc96-mono-db-1`, nem a 5432), parado e removido ao fim. `w3_old` recebeu antes as migrations de `origin/main` (0000 a 0007), por um config temporário do drizzle-kit apontado para uma cópia de `drizzle/` de `main`:

```
== fresh
[✓] migrations applied successfully!
real	0m0.319s
== already migrated (0000-0007)
[✓] migrations applied successfully!
real	0m0.212s
== again
[✓] migrations applied successfully!
```

```
w3_fresh migrations|9
tc96_app grants|DELETE,INSERT,SELECT,UPDATE
index|sign_in_attempts_attempted_at_idx
index|sign_in_attempts_email_attempted_at_idx
index|sign_in_attempts_pkey
w3_old migrations|9
tc96_app grants|DELETE,INSERT,SELECT,UPDATE
index|sign_in_attempts_attempted_at_idx
index|sign_in_attempts_email_attempted_at_idx
index|sign_in_attempts_pkey
```

`bun run check` (2 min 18 s; format, lint, typecheck, test e test:tooling; 30 workspaces, 1.406 testes, 0 falhas, 0 pulados). A primeira rodada falhou em `test:tooling`, porque o manifesto de `@tc96/auth-schemas` ganhou a entrada `./errors` e `packages/tooling/package-checks/test/manifest.test.ts` a fixa:

```
@tc96/package-checks test: +       "./errors": "isomorphic",
[...]
@tc96/package-checks test: (fail) the tc96 manifests of the repository > each workspace declares the family, kind and platforms of the TPL-01 table (item 4, decision 2) [0.66ms]
```

Depois de fixar a entrada:

```
$ bun fmt --check
All 969 files are formatted.
$ oxlint && knip
[...] (só avisos que já existiam em main)
[...]
@tc96/database test: Ran 123 tests across 13 files. [38.04s]
@tc96/auth-config test: Ran 60 tests across 8 files. [24.22s]
@tc96/auth-api test: Ran 31 tests across 4 files. [6.82s]
@tc96/api test: Ran 182 tests across 16 files. [43.98s]
@tc96/web test: Ran 114 tests across 12 files. [1.74s]
@tc96/admin test: Ran 118 tests across 19 files. [4.81s]
[...]
real	2m17.733s
EXIT=0
```

Depois do merge da W2 auditada (`e1e9b7e`), `bun run check` de novo (2 min 19 s; 30 workspaces, 1.411 testes, 0 falhas, 0 pulados; o admin passou de 118 para 123 testes, os da W2):

```
All 969 files are formatted.
[...]
@tc96/api test: Ran 182 tests across 16 files. [43.89s]
@tc96/admin test: Ran 123 tests across 19 files. [5.10s]
[...]
real	2m18.627s
EXIT=0
```

`bun run agent-docs:check`:

```
@tc96/agent-docs check: overlap12_total	0
@tc96/agent-docs check: Exited with code 0
```

`bun run test:e2e`, num Postgres só desta execução (`docker compose -p w3-e2e up -d --wait db`, removido com o volume no fim), com o `apps/playwright/.env` criado pelo dono (link para o da W2): 2 min 40 s.

```
@tc96/playwright e2e: Running 35 tests using 1 worker
[...]
@tc96/playwright e2e:   35 passed (2.7m)
@tc96/playwright e2e: Exited with code 0
```

`bun run test:e2e -- src/auth/ --repeat-each 3`: 4 min 59 s, os 23 testes de `src/auth/` três vezes, mais o setup e o teardown.

```
@tc96/playwright e2e: Running 71 tests using 1 worker
[...]
@tc96/playwright e2e:   71 passed (5.0m)
```

A primeira tentativa num Postgres novo parou antes dos testes: `Error: Timed out waiting 120000ms from config.webServer.` A api recusa subir sem o banco `tc96_e2e` (`assertRowLevelSecurityApplies` consulta o banco no boot: `PostgresError: database "tc96_e2e" does not exist`), e o global setup só cria esse banco depois que os servidores sobem. Um `createdb -U postgres tc96_e2e` vazio antes da execução destravou; o global setup o apaga e recria em seguida. Item aberto na seção 5.

## 3. Dependências adicionadas

Nenhuma. O `@tc96/auth-config` passa a importar `better-auth/api` (`createAuthMiddleware`, `APIError`), um subpath do `better-auth` que ele já declara.

## 4. Desvios

- Os testes da api se chamam `sign-up.test.ts`, `sign-in.test.ts` e `password-reset.test.ts`, não `*.acceptance.test.ts` como o plano das sub-issues sugeria: o repositório nomeia o arquivo pelo alvo, sem o sufixo (`docs/guidelines/testing.md`, seção 5), como a W2 fez. O plano citava `packages/auth/actions/test/sign-in-attempts.acceptance.test.ts`, `packages/auth/schemas/test/password.acceptance.test.ts` e `apps/web/test/auth.acceptance.test.tsx`: os casos foram para os arquivos que já existiam do mesmo alvo (`auth-messages.test.ts`, `validators.test.ts`, `auth-pages.test.tsx`).
- A tabela é `sign_in_attempts`, como a #149 pede, e guarda só as falhas (uma linha por 401).
- `test/tenancy.test.ts` do `@tc96/database`: a allowlist `notTenantOwned` usa o nome SQL das tabelas, e a anotação `satisfies Partial<Record<keyof typeof schema, string>>` só aceitava nomes que também fossem exports (`sign_in_attempts` não é). Ela virou `satisfies Record<string, string>`; o próprio verificador já recusa uma entrada que não é tabela do schema.
- Os textos dos cenários AUTH-SIGNUP-15 a 30, AUTH-VERIFY-09 e 10, AUTH-SIGNIN-13 a 31, AUTH-FORGOT-09 a 12 e AUTH-RESET-12 a 24 não existiam no repositório (a issue só cita os IDs; o `.specs/136` não existe nesta máquina). Foram escritos a partir do "Done when" de cada regra e do plano de cada sub-issue.
- AUTH-RESET-11 ("um link com mais de 1 h é recusado") foi aposentado: o link passou a valer 30 minutos, e AUTH-RESET-12 e 13 tomam o lugar.
- `AUTH_LINK_LIFETIME_TEXT.resetPassword` de `@tc96/vocabulary` dizia "1 hora" e passou a "30 minutos"; nenhum código o importa hoje.
- O status da spec continua `Draft`: o implementador não muda a spec; a ordem de construir veio do dono, pela sessão que abriu esta.

## 5. Itens abertos

- O limite por e-mail lê e grava sem trava: tentativas simultâneas do mesmo e-mail podem passar de 5 antes de a contagem ver as falhas umas das outras. Inferência: o limite por IP do Better Auth (3 por 10 s em produção) segura o caso comum, porque as tentativas paralelas de um cliente caem no mesmo balde.
- Um 429 `TOO_MANY_ATTEMPTS` diz que o e-mail teve 5 falhas recentes (não que a conta existe: um e-mail desconhecido é limitado igual, AUTH-SIGNIN-25). Quem conhece o e-mail de alguém pode bloquear o login dessa pessoa por 15 minutos, de qualquer IP; é o efeito pedido pela R11.
- `sign_in_attempts` guarda e-mails em claro por até 15 minutos depois da última falha de qualquer e-mail (a limpeza roda a cada falha nova; sem falhas novas, as linhas antigas ficam até a próxima).
- O pedido de reenvio do link de verificação (`/send-verification-email`) não passa pela normalização do e-mail: só cadastro, login e pedido de redefinição passam, como a #147 pede.
- Num Postgres novo, `bun run test:e2e` não sobe: a api consulta o banco `tc96_e2e` no boot, antes de o global setup criá-lo, e o Playwright estoura os 120 s do `webServer` (seção 2). Vem da checagem de RLS no boot (W5), não desta wave; contorno: `createdb tc96_e2e` uma vez.

## 6. O que um projeto perde

Um projeto nascido antes desta wave:

- aceita `" Ana@X.com "` como e-mail inválido no cadastro e no login pela api, e o pedido de redefinição com maiúsculas não acha a conta: faltam `normalizeEmail` em `@tc96/auth-schemas/validators` e `src/email-normalization.ts` com o `hooks.before` de `createAuth` (`packages/auth/config/src/create-auth.ts`);
- não tem limite de falhas por e-mail, só o limite por IP do Better Auth em produção: faltam `src/sign-in-limit.ts` e os hooks em `createAuth`, a opção `signInAttempts`, a tabela `sign_in_attempts` (`packages/infra/database/src/schemas/auth.ts` e a migration `0008_sign_in_attempts.sql`, a gerar por `db:generate` no próprio projeto se a numeração dele divergir), `createSignInAttemptStore` em `@tc96/database/stores`, a entrada `sign_in_attempts` da allowlist de `test/tenancy.test.ts`, e o `composeAuth` passando o store (`apps/api/src/auth-options.ts`);
- tem o link de redefinição de 1 hora, e um pedido novo não invalida o anterior: faltam `src/password-reset.ts` (`RESET_LINK_LIFETIME_SECONDS`, `dropEarlierResetLinks`), `resetPasswordTokenExpiresIn` e o `databaseHooks.verification` em `createAuth`;
- não tem a entrada `@tc96/auth-schemas/errors` (`TOO_MANY_ATTEMPTS_CODE`, `FORBIDDEN_ORIGIN_CODE`), nem as mensagens pt-BR delas em `AUTH_ERROR_MESSAGES` de `@tc96/auth-actions`, nem a entrada no pino de `packages/tooling/package-checks/test/manifest.test.ts`;
- não tem os testes e cenários: `apps/api/test/sign-up.test.ts`, `sign-in.test.ts`, `password-reset.test.ts`, `createMailedTestAuth` em `apps/api/test/test-auth.ts`, `packages/auth/config/test/sign-in-limit.test.ts`, `packages/infra/database/test/stores/auth.test.ts`, os casos novos em `email.test.ts`, `compose-auth.test.ts`, `auth-messages.test.ts`, `validators.test.ts` e `auth-pages.test.tsx`, e as linhas novas de `test-cases/authentication/`.

Fora desta wave e intocados: login social, link mágico e MFA (fora da #136); o provedor de e-mail de produção (W9); CORS e a checagem de `Origin` (W4, R21 e R22; só a mensagem pt-BR de `FORBIDDEN_ORIGIN` entrou, pela #152); organizações (W6); permissão por rota (W8).
