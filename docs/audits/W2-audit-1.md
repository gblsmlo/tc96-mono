# Auditoria W2, rodada 1

- Data: 2026-12-16
- Auditor: agente Claude Code, modelo Claude Opus 5.5 (`claude-opus-5-5`), sessão nova, sem a conversa do implementador
- Commit auditado: `b779c43` (branch `wave/w2-shared-session`, PR #177), conferido também mesclado localmente com `origin/main` @ `63c6097` (W5), no commit local `ba44988`
- Veredito: FAIL

## Entradas recebidas

Só arquivos, conforme a AUD-02:

- `docs/process/audit.md`, `docs/process/waves.md`
- A spec `docs/waves/foundation/W2-shared-session.md`; a issue #136 (R1 a R4, R16 a R20, "Decisions", "Out of scope") e as sub-issues #137, #141, #143, #144, #145, #146, #156, #157 (`gh issue view`)
- Na branch auditada: `docs/waves/foundation/W2-delivery.md`, os arquivos novos e mudados em `test-cases/`, o diff `git diff origin/main...origin/wave/w2-shared-session` (28 arquivos)
- `AGENTS.md`, `packages/auth/AGENTS.md`, `apps/api/AGENTS.md`, `apps/admin/AGENTS.md`, `apps/admin/src/features/auth/AGENTS.md`, `apps/web/AGENTS.md`, `apps/playwright/AGENTS.md`, `docs/architecture/overview.md`, `docs/guidelines/testing.md`
- O código da branch além do diff, para seguir as chamadas (o admin, o `app.ts` do api, as migrations e a nota de entrega da W5 vinda de `main`)
- As notas da pasta compartilhada das sessões: só registram quem segurava o Postgres e as portas; nenhuma opinião sobre a entrega

## Critérios de aceite

| ID | Resultado | Como foi conferido |
| --- | --- | --- |
| W2-AC1 (R1) | Atendido | Sonda A (abaixo): em https com `AUTH_COOKIE_DOMAIN`, o sign-in responde `__Secure-better-auth.session_token=…; Max-Age=2592000; Domain=example.com; Path=/; HttpOnly; Secure; SameSite=Lax`. Em http, `apps/api/test/session.test.ts:89` verde: sem `Domain`, sem `Secure`. Mutações M1 e M4 derrubam as provas. |
| W2-AC2 (R2) | Atendido no api; **não chega ao navegador pelas chamadas de dados do admin** (achado 1) | Sonda F: leitura a 15 d − 1 s não renova; a 15 d exatos, 15 d + 1 s e 29 d 23 h 59 renova com `Max-Age=2592000`; a 30 d + 1 s responde 401 e apaga o cookie. Sonda B: o cookie renovado volta em 200, 404, 422 (query e body), 403 `no-organization`, 403 `missing-permission` e 500. Sonda C: quem descarta a renovação deixa o navegador com o `Max-Age` antigo. O relógio é o do servidor (`Date.now()` e `expiresAt` no banco); o cookie só leva token e assinatura, então o cliente não move o prazo. |
| W2-AC3 (R3, R4) | Atendido | `apps/api/test/session.test.ts:174` a `:217` verdes e derrubados pelas mutações. Sonda D: depois do sign-out, o cookie antigo responde 401 em `/me`, `/tasks` e `/users`, e `null` em `/api/auth/get-session`. Sonda A: em https o cookie de saída leva `Domain=example.com; Secure`, então apaga o cookie do domínio pai. |
| W2-AC4 (R16, R17) | Não conferido no navegador; conferido por partes | Sem `apps/playwright/.env` no checkout de conferência, o e2e não rodou (ver "Não conferido"). A volta à página pedida: 14 entradas contra `absoluteReturnTo` e `readReturnTo` (`https://evil.example`, `//evil`, `/\evil`, `/%2F%2Fevil`, `/%252F%252Fevil`, `http://localhost:4000@evil`, `http://localhost:4000.evil`, `javascript:`, `/..//evil`, com espaço, com tab, em caixa alta, porta vizinha) caem na home do admin; nenhum redirecionamento aberto encontrado. Mutação M10 derruba AUTH-RETURN-09 e 13. |
| W2-AC5 (R19, R20) | Não conferido no navegador; conferido no api | Sonda D: a sessão que web e admin dividem é a mesma linha; depois do sign-out por qualquer um, o cookie antigo é recusado em toda leitura do api. Mutações M12 e M13 derrubam `apps/web/test/sign-out-button.test.tsx`. |
| W2-AC6 (R18) | Atendido por teste de unidade; navegador não conferido | `apps/admin/src/features/auth/lib/require-session.ts:16` só exige `user`. Mutação M11 derruba `apps/admin/test/session.test.ts` (2 testes). |

## Comandos rodados de novo

Todos no checkout de conferência (`b779c43` mesclado com `origin/main` @ `63c6097`, merge sem conflito). Bun 1.4.6 (o repositório fixa 1.4.5).

`bun install --frozen-lockfile`:

```
531 packages installed [2.81s]
```

`bun run check` (2 min 14 s, `EXIT=0`). Format, lint e os testes por workspace:

```
All 958 files are formatted.
$ oxlint && knip
[...] (avisos só em arquivos que a W2 não toca)
@tc96/auth-config test: Ran 46 tests across 7 files. [17.13s]
@tc96/auth-api test: Ran 31 tests across 4 files. [6.97s]
@tc96/auth-actions test: Ran 115 tests across 17 files. [179.00ms]
@tc96/api test: Ran 143 tests across 13 files. [33.43s]
@tc96/admin test: Ran 118 tests across 19 files. [9.27s]
@tc96/web test: Ran 111 tests across 12 files. [2.05s]
@tc96/database test: Ran 119 tests across 12 files. [41.63s]
[...]
EXIT=0
```

Todo workspace com `0 fail`. O admin tem 118 testes e não 116 como na nota: os 2 a mais vêm da W5 mesclada. O teste de `auth-options.test.ts` que a nota viu estourar 60 s passou aqui (carga da máquina em 0,8).

`bun run agent-docs:check`:

```
@tc96/agent-docs check: overlap12_total	0
@tc96/agent-docs check: Exited with code 0
```

`bun run test:e2e`: não rodado (ver "Não conferido").

### Sondas

Um arquivo de teste descartável no checkout de conferência (`apps/api/test/zz-audit-probe.test.ts`, apagado antes do `check`), com PGlite e `setSystemTime`, 11 testes, 11 passaram. Saída literal:

```
A sign-in   : __Secure-better-auth.session_token=FSOv…; Max-Age=2592000; Domain=example.com; Path=/; HttpOnly; Secure; SameSite=Lax
A renewal   : 200 __Secure-better-auth.session_token=FSOv…; Max-Age=2592000; Domain=example.com; Path=/; HttpOnly; Secure; SameSite=Lax
A sign-out  : 200 [ "__Secure-better-auth.session_token=; Max-Age=0; Domain=example.com; Path=/; HttpOnly; Secure; SameSite=Lax",
A reuse /me : 401
A expired   : 401 [ "__Secure-better-auth.session_token=; Max-Age=0; Domain=example.com; Path=/; HttpOnly; Secure; SameSite=Lax",
B 200 GET /tasks               -> status 200 | Set-Cookie: yes | db renewed: true
B 404 GET /tasks/999           -> status 404 | Set-Cookie: yes | db renewed: true
B 422 GET /tasks?limit=abc     -> status 422 | Set-Cookie: yes | db renewed: true
B 422 POST /tasks {}           -> status 422 | Set-Cookie: yes | db renewed: true
B 400 POST /tasks not-json     -> status 400 | Set-Cookie: NO | db renewed: false
B 403 member GET /users        -> status 403 | Set-Cookie: yes | db renewed: true
B 403 lonely GET /tasks        -> status 403 | Set-Cookie: yes | db renewed: true
B 500 handler throws -> status 500 | Set-Cookie: yes | db renewed: true
C day 15+1m GET /tasks  : 200 Set-Cookie yes (dropped by admin)
C day 15+2m GET /me     : 200 Set-Cookie NO
C day 29    GET /me     : 200 Set-Cookie NO
C db expiresAt (days after sign-in): 45.00069444444444
D sign-out 200
D reuse /me                        401
D reuse /tasks?limit=20&offset=0   401
D reuse /users?limit=20&offset=0   401
D reuse /api/auth/get-session      200 null
E renewed: yes items: ["of A"] activeOrg before/after: 1 1
E B reads A task 2 at day 15+: 404
F exactly 15d 200 better-auth.session_token=RIBm…; Max-Age=2592000; Path=/; HttpOnly; SameSite=Lax
F 15d - 1s   200 no cookie
F 15d + 1s   200 better-auth.session_token=Q5QB…; Max-Age=2592000; Path=/; HttpOnly; SameSite=Lax
F 29d 23h59  200 better-auth.session_token=JQ34…; Max-Age=2592000; Path=/; HttpOnly; SameSite=Lax
F 30d + 1s   401 better-auth.session_token=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax
 11 pass
 0 fail
```

O 400 de um corpo que não é JSON não lê a sessão (o parse vem antes do `transform`), então não renova nem no banco nem no cookie: coerente.

### Provas quebradas de propósito

Cada mutação aplicada no código, o teste rodado, o arquivo restaurado (`git checkout`). Todas derrubaram a prova que afirmam:

| # | Mutação | Teste rodado | Falharam |
| --- | --- | --- | --- |
| M1 | `expiresIn` de 7 dias | `apps/api/test/session.test.ts` | 6 de 12 |
| M2 | `updateAge` de 14 dias | idem | 1 ("a read a minute short of 15 days…") |
| M3 | `updateAge` de 16 dias | idem | 1 ("a read 15 days and a minute later…") |
| M4 | `crossSubDomainCookies.enabled: false` | idem | 1 ("on https is Secure…") |
| M5 | `authPlugin` sem repassar o `Set-Cookie` | `session.test.ts`; `auth-plugin.test.ts` | 2 de 12; 1 de 14 |
| M6 | `authPlugin` repassando só depois do 401 | `session.test.ts` | 1 ("…unread for more than 30 days…") |
| M7 | `fetchSessionUser` sem chamar `onSetCookie` | `fetch-session-user.test.ts` | 2 de 7 |
| M8 | `onSetCookie` só no 200 | idem | 1 (o caso 401) |
| M9 | `sessionOfRequest` sem `onSetCookie` | `auth-request.test.ts`, `session.test.ts` (admin) | 2 de 24 |
| M10 | `readReturnTo` sem `safeRedirect` | `auth-request.test.ts`, `return-to.test.ts` | 2 de 17 |
| M11 | `requireSession` exigindo `role` | `session.test.ts` (admin) | 2 de 14 |
| M12 | `SignOutButton` sem chamar `signOut` | `sign-out-button.test.tsx` | 2 de 2 |
| M13 | `SignOutButton` sem ir a `/sign-in` | idem | 1 de 2 |

## Achados

| # | Severidade | Regra ou critério | Local | O que está errado | Evidência |
| --- | --- | --- | --- | --- | --- |
| 1 | Major | W2-AC2 (R2) e o terceiro item de "Em escopo" da spec: "O cookie renovado chegando ao navegador por toda rota da api e pelo admin (#144, #145)" | `apps/admin/src/features/core/api/api-client.ts:20`; `apps/admin/src/features/tasks/functions/tasks.server.ts:6`, `:17`, `:26`, `:37`; `apps/admin/src/features/users/functions/users.server.ts:6`, `:18`, `:30` | As server functions de dados do admin chamam rotas `{ permission }` do api, que renovam a sessão no banco e respondem o `Set-Cookie`; o admin descarta esse cabeçalho. Depois disso a guarda não renova mais (o banco já foi renovado), e o navegador fica com o `Max-Age` do sign-in. Um usuário que usa só o admin, ativo todo dia, perde a sessão no dia 30, enquanto o banco a mantém até o dia 45. | Sonda C: `GET /tasks` a 15 d + 1 min responde o cookie renovado; `GET /me` (a guarda) a 15 d + 2 min e a 29 d responde sem `Set-Cookie`; `expiresAt` fica em 45 dias. Inferência: o gatilho comum é voltar a uma aba parada do admin, porque o `QueryClient` usa `staleTime: 30_000` (`apps/admin/src/router.tsx:11`) e o padrão do TanStack Query v5 refaz as consultas no foco da janela sem passar pelo `beforeLoad`; uma mutação (`createTaskFn`, `updateTaskFn`) depois do dia 15 também basta. Uma linha: repassar o `Set-Cookie` das respostas do api no `apiFetcher` do admin, como o `sessionOfRequest` faz. |
| 2 | Minor | Cenário AUTH-SESS-20 de `test-cases/authentication/session.md`; item 10 de `audit.md` (deriva da documentação) | `test-cases/authentication/session.md:26` e `:30` | O cenário restringe o caminho do admin à "guarda do admin", e a lacuna afirma que "a guarda do admin é a única leitura da sessão que passa por um servidor intermediário". É falso: as server functions de tasks e users também leem a sessão pelo api (achado 1). O cenário e a inferência escondem exatamente o caminho que não repassa o cookie. | Leitura do código citado no achado 1 e a sonda C. |

## Observações

- **As três lacunas deixadas pelo implementador:**
  - AUTH-SESS-20 provado por partes: aceitável no api e na guarda. A sonda B mostra o cookie renovado em todo tipo de resposta de uma rota protegida, inclusive 403, 404, 422 e 500, e os testes do admin rodam no `createServerEntry` real do TanStack Start, então o `Set-Cookie` múltiplo sai de fato. O que falta é o caminho de dados do admin (achado 1), não a prova no navegador.
  - As chamadas de dados do admin sem repasse: é o achado 1. A nota de entrega a trata como item aberto fora de escopo; a spec a põe em escopo ("pelo admin"). Não é Blocker porque o banco renova e nenhuma sessão é contornada; é Major porque o usuário vê a sessão cair.
  - A combinação com a W5, não testada pelo implementador: mesclada aqui sem conflito, `bun run check` verde. A sonda E mostra que a renovação mantém `active_organization_id` e que, depois dela, o dono de A só lista as tarefas de A e o dono de B recebe 404 na tarefa de A. A migration `0003_app_role.sql` dá `UPDATE` em todas as tabelas à `tc96_app`, e `sessions` não tem RLS, então a renovação não depende de a role ser superusuário. Não conferido com Postgres real e a role `tc96_api` (ver abaixo).
- A renovação acontece também a 15 dias exatos (`updateAge` é comparado com `<=`). A R2 diz "mais de 15 dias". A diferença é de um instante e não muda nada para o usuário.
- O botão "Sair" da web aparece também quando a página de tasks mostra "sem sessão" (item aberto da nota de entrega). Nenhuma regra da spec trata disso.
- A spec da W2 e a linha dela no roteiro (`docs/waves/foundation/README.md:34`) seguem `Draft`, embora a wave esteja em auditoria (`docs/process/waves.md`, "Status de uma wave"). Mudar o status é papel do dono e do planejador, não do implementador.
- `apps/web/src/features/auth/index.ts` ganhou um `export *`, mas mantém quatro `export { X } from` que já existiam; o `AGENTS.md` pede só `export *` num barrel. O problema já existia antes desta wave.
- Os READMEs de `packages/auth/config`, `packages/auth/api` e `packages/auth/actions` receberam texto em inglês; o `AGENTS.md` raiz pede `README.md` em pt-BR. Esses READMEs já eram todos em inglês antes da wave.
- Escopo: o diff não traz nada de "Fora de escopo" (cadastro, sign-in, redefinição, CORS, checagem de `Origin`, checagem de papel). A retirada dos IDs de regra dos comentários de `create-auth.ts` e `auth-plugin.ts` segue o `AGENTS.md`. Nenhum comentário novo cita ID de regra.
- Toda prova citada em `session.md`, `admin-session.md` e `return-to.md` aponta para um arquivo e um nome de teste que existem.

## Não conferido

- **`bun run test:e2e` e as jornadas no navegador** (W2-AC4, W2-AC5, W2-AC6 "no navegador"; a regressão das demos anteriores, item 8 de `audit.md`): o checkout de conferência não tem `apps/playwright/.env`, e uma regra de permissão destas sessões impede copiar os `.env.example`. Por isso as 6 provas de `apps/playwright/src/auth/shared-session.e2e.ts` e `sign-out.e2e.ts` não rodaram aqui, nem com a regra quebrada.
- **Acessibilidade e teclado do "Sair" da web** (item 9 de `audit.md`): pede o navegador, que não subiu pelo mesmo motivo. Pela leitura: é um `Button` de `@tc96/ui` com texto visível, e a falha aparece em `role="alert"`.
- **Os atributos do cookie vistos num navegador real**, em particular o cookie host-only de `localhost` dividido entre as portas 3000, 3001 e 4000, e o `Set-Cookie` múltiplo de um server function do admin numa navegação do lado do cliente.
- **A W5 com Postgres real e a role `tc96_api`**: as sondas rodaram em PGlite, como superusuário.
- **O nível de raciocínio do implementador (AUD-08)**: o auditor não tem essa informação.

## Resposta do implementador

