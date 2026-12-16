# W1: Nota de entrega

Spec: `docs/waves/foundation/W1-green-nightly.md` (branch `docs/waves-structure`, PR #173).

## Causa

O defeito é do teste, não do app nem do setup.

- `/users` é uma seção de configurações do admin: `apps/admin/src/config/navigation.ts:16-17` (`SETTINGS_NAVIGATION`).
- Numa página de configurações a shell passa `settings` (`apps/admin/src/layouts/admin-shell.tsx:64`), e a barra
  lateral troca o rodapé com o menu da conta por nada: `packages/ui/src/blocks/shell/app-shell-floating-sidebar/app-shell-floating-sidebar.tsx:100`
  (`{settings ? null : ( <SidebarFooter> <UserMenu … />`). Isso veio no commit `070759e` (2026-12-06), de propósito:
  a barra de configurações mostra "Voltar ao app" e a navegação de configurações.
- Os dois testes abriam `/users` e esperavam o botão do menu da conta (`adminAccountMenu`), que ali não existe:
  `apps/playwright/src/auth/admin-guard.e2e.ts:44` e `:59` e `apps/playwright/src/auth/sign-out.e2e.ts:32-33`, na
  versão de `33259a0`. O nightly só nasceu em `33259a0` (2026-12-14); a suíte de navegador fora dele roda só sob
  demanda, por isso a falha apareceu na primeira execução agendada.

O snapshot da página na falha local mostra a barra de configurações, sem o menu da conta:

```yaml
- list:
  - listitem:
    - link "Voltar ao app":
      - /url: /tasks
- navigation "Navegação de configurações":
[...]
  - heading "Sem permissão" [level=1]
```

Correção, no teste: os dois abrem `/tasks`, uma seção principal, onde a barra lateral tem o menu da conta. A rota
continua privada, então o que os testes provam (AUTH-SESSION-03, AUTH-SESSION-10, AUTH-RETURN-01 e 02) não muda; os
títulos dos testes, que o `test-cases/` cita, ficam iguais.

## 1. Critérios

| ID | Onde | Como foi conferido |
| --- | --- | --- |
| W1-AC1 | `apps/playwright/src/auth/admin-guard.e2e.ts:45`, `:59`; `apps/playwright/src/auth/sign-out.e2e.ts:33`, `:61`, `:66` | `--repeat-each 5` nos dois arquivos: 22 passaram (abaixo) |
| W1-AC2 | — | `bun run test:e2e`: 31 passaram (abaixo) |
| W1-AC3 | — | Não conferível antes do merge: depende da próxima execução do `nightly` na `main` |
| W1-AC4 | Seção "Causa" acima | Esta nota |
| W1-AC5 | O diff | Nenhum `skip`, `fixme` ou `only` acrescentado; o diff só troca `/users` por `/tasks` e o título `Usuários` por `Tasks` |

### #115

Não é a mesma causa. A #115 é o `hydrated(page)` (`apps/playwright/src/fixtures.ts:16`) esperando a ilha do
`/sign-in` da web perder o `ssr` por mais de 5 s; as duas falhas deste nightly são um botão que nunca é renderizado
no admin, e no mesmo nightly o setup passou (`✓ 1 [setup] › src/auth.setup.e2e.ts:7:1 […] (9.3s)`). A #115 também não
reproduziu aqui: o setup passou 20 vezes seguidas num servidor recém-subido (abaixo). A #115 fica aberta: o critério
dela pede a causa lida do trace de uma execução que falha, e nenhuma falhou.

## 2. Comandos rodados

Bun 1.4.6 na máquina (o `package.json` fixa `bun@1.4.5`). Com ele, o `bun --bun playwright test` não carregava o
`apps/playwright/.env` sozinho, então os comandos de navegador abaixo, até a seção "Depois do `--env-file`", rodaram
com `bun --env-file=apps/playwright/.env run test:e2e …`. A seção "Depois do `--env-file`" roda os comandos padrão.

Reprodução, antes da correção (51 s, 2 arquivos, 6 testes, 4 passaram, 2 falharam, 0 pulados):

```
bun --env-file=apps/playwright/.env run test:e2e -- src/auth/admin-guard.e2e.ts src/auth/sign-out.e2e.ts --project=chromium
[...]
    Error: expect(locator).toBeVisible() failed
    Locator: getByRole('button', { name: 'Pessoa E2E 0971f21a' })
    Expected: visible
    Timeout: 5000ms
    Error: element(s) not found
[...]
    > 33 |     await expect(adminAccountMenu(page, account.name)).toBeVisible()
[...]
  2 failed
    [chromium] › src/auth/admin-guard.e2e.ts:40:1 › an admin route without a session goes to sign-in and comes back to it @auth
    [chromium] › src/auth/sign-out.e2e.ts:28:1 › "Sair" ends the session, and the next admin route goes back to sign-in @auth
  4 passed (50.7s)
```

W1-AC1, depois da correção (1 min 52 s, 2 arquivos mais setup e teardown, 22 testes, 22 passaram, 0 falharam, 0 pulados):

```
bun --env-file=apps/playwright/.env run test:e2e -- src/auth/admin-guard.e2e.ts src/auth/sign-out.e2e.ts --project=chromium --repeat-each 5
[...]
  ✓   2 [chromium] › src/auth/admin-guard.e2e.ts:40:1 › an admin route without a session goes to sign-in and comes back to it @auth (4.6s)
[...]
  ✓   5 [chromium] › src/auth/sign-out.e2e.ts:28:1 › "Sair" ends the session, and the next admin route goes back to sign-in @auth (8.7s)
[...]
  ✓  18 [chromium] › src/auth/admin-guard.e2e.ts:40:1 › an admin route without a session goes to sign-in and comes back to it @auth (4.4s)
[...]
  ✓  21 [chromium] › src/auth/sign-out.e2e.ts:28:1 › "Sair" ends the session, and the next admin route goes back to sign-in @auth (7.9s)
  ✓  22 [teardown] › src/auth.teardown.e2e.ts:5:1 › removes the session user (132ms)

  22 passed (1.9m)
```

#115, setup repetido (2 min 4 s, setup e teardown, 21 testes, 21 passaram, 0 falharam, 0 pulados):

```
bun --env-file=apps/playwright/.env run test:e2e -- --project=setup --repeat-each 20
[...]
  ✓  20 [setup] › src/auth.setup.e2e.ts:7:1 › signs the session user in through the web and saves the session (5.9s)
  ✓  21 [teardown] › src/auth.teardown.e2e.ts:5:1 › removes the session user (146ms)
  21 passed (2.1m)
```

Autoconferência, na ordem de `docs/process/waves.md`:

`bun install --frozen-lockfile` (0,8 s): sai com 0.

`bun run check` (1 min 59 s; 30 suítes `bun test`, 152 arquivos, 1288 testes, 1288 passaram, 0 falharam, 0 pulados):

```
$ bun run format:check && bun run lint && bun run typecheck && bun run test && bun run test:tooling
$ bun fmt --check
All 950 files are formatted.
$ oxlint && knip
[...] (9 warnings, todos em arquivos que esta wave não toca)
$ bun run --parallel --filter '*' typecheck
[...]
@tc96/test-kit test:  7 pass
@tc96/test-kit test:  0 fail
@tc96/test-kit test: Ran 7 tests across 2 files. [4.29s]
@tc96/test-kit test: Exited with code 0
```

`bun run agent-docs:check`: sai com 0.

```
@tc96/agent-docs check: overlap12_total	0
@tc96/agent-docs check: Exited with code 0
```

W1-AC2, `bun run test:e2e` (2 min 9 s, 19 arquivos, 31 testes, 31 passaram, 0 falharam, 0 pulados):

```
bun --env-file=apps/playwright/.env run test:e2e
[...]
Running 31 tests using 1 worker
[...]
  31 passed (2.1m)
```

### Depois do `--env-file`

Comandos padrão, sem `--env-file` digitado.

`bun run test:e2e:scope auth --list` (0,7 s, 11 arquivos, 21 testes listados, sai com 0):

```
Total: 21 tests in 11 files

scope auth (list only)
step    time  ok   files  tests  passed  failed  skipped
format  0.0s  yes  9
list    0.6s  yes  11     21
TOTAL   0.6s  yes
```

`bun run test:e2e`, da raiz (2 min 15 s, 19 arquivos, 31 testes, 31 passaram, 0 falharam, 0 pulados):

```
$ bun run --filter '@tc96/playwright' e2e
[...]
Running 31 tests using 1 worker
[...]
  31 passed (2.2m)
```

`bun test` em `apps/playwright` (6 arquivos, 100 testes, 100 passaram, 0 falharam, 0 pulados):

```
 100 pass
 0 fail
Ran 100 tests across 6 files. [138.00ms]
```

`bun run check` (2 min 5 s; 30 suítes, 152 arquivos, 1288 testes, 1288 passaram, 0 falharam, 0 pulados; os mesmos 9
avisos do lint, em arquivos que esta wave não toca):

```
$ bun fmt --check
All 950 files are formatted.
[...]
```

## 3. Dependências adicionadas

Nenhuma.

## 4. Desvios

- O roteiro de demo e o AC1 pedem `bun run test:e2e:scope auth`; a reprodução e o AC1 rodaram os dois arquivos com
  `bun run test:e2e -- <arquivos>`, o outro caminho que a tarefa permite, pelo carregamento do `.env` (abaixo).
- Fora da spec, a pedido do dono: toda chamada do Playwright passa `--env-file=.env` explícito. Com Bun 1.4.6,
  `bun --bun playwright test` em `apps/playwright` não carregava o `.env` da pasta (`bun -e` na mesma pasta carrega), e
  `bun run test:e2e` falhava com `Invalid environment: E2E_DATABASE_URL, E2E_OWNER_URL, E2E_BETTER_AUTH_SECRET`.
  Mudou: o script `e2e` (`apps/playwright/package.json:11`), o comando do escopo
  (`apps/playwright/src/test-scope-cli.ts:79`) e onde o comando aparece escrito (`apps/playwright/playwright.config.ts:6`,
  `apps/playwright/README.md:3`, `docs/TESTING.md:119`, `test-cases/README.md:48-50`), mais uma frase em
  `docs/ENV.md` seção 6. Sem o arquivo, como no CI, o Bun segue sem erro, e o shell continua vencendo o arquivo. Se o
  Bun 1.4.5 se comporta diferente não foi conferido.

## 5. Itens abertos

- #115 continua aberta: não reproduziu em 20 execuções, e a causa não foi lida de um trace.

## 6. O que um projeto perde

Um projeto nascido antes desta wave tem os dois specs abrindo `/users` e falhando no nightly (ou em qualquer
`bun run test:e2e`) desde que a barra de configurações esconde o menu da conta. Para portar: em
`apps/playwright/src/auth/admin-guard.e2e.ts` e `apps/playwright/src/auth/sign-out.e2e.ts`, trocar `/users` por
`/tasks`, o título `Usuários` por `Tasks` e o cookie esperado por `/tasks?limit=20&offset=0`.

Também perde o `--env-file=.env` do Playwright: com Bun 1.4.6, `bun run test:e2e` e `bun run test:e2e:scope` param em
`Invalid environment`. Para portar: `--env-file=.env` depois de `--bun` no script `e2e` de `apps/playwright/package.json`
e no comando de `apps/playwright/src/test-scope-cli.ts`.
