# @tc96/e2e

A suíte de navegador do template (kind `runner`, privado): Playwright rodando sob Bun (`bun --bun playwright test`), contra a api, a web e o admin de verdade, num banco só seu. Fica fora do `bun run check`; no CI roda só sob demanda (`.github/workflows/e2e.yml`).

```
playwright.config.ts      só monta o que está em src/ (o boundaries não lê arquivos de config)
src/
  env.ts                  readE2eEnv: o env do runner, que recusa o banco de dev
  global-setup.ts         cria o banco e2e, roda o db:migrate nele e esvazia users
  web-servers.ts          api, web e admin nas portas e2e, cada um com o próprio env
  fixtures.ts             test com env, db (createDb, sem processo filho) e cleanupUser; uniqueEmail, hydrated
  session-user.ts         o usuário da sessão salva e o caminho de .auth/user.json
  e2e/                    os specs, *.e2e.ts
    auth.setup.e2e.ts     projeto setup: cria a conta pela api, entra pela web, salva .auth/user.json
    auth.teardown.e2e.ts  teardown do setup: remove o usuário da sessão
    smoke/                @smoke: a fiação de ponta a ponta
test/
  env.test.ts             o env recusa o DATABASE_URL de packages/infra/database/.env.example
  collect.test.ts         o bun test não coleta nenhum *.e2e.ts
```

## Passos, num clone limpo

```sh
bun install
docker compose up -d --wait db                                       # Postgres; o init cria o role tc96_api
cp packages/tooling/e2e/.env.example packages/tooling/e2e/.env       # banco tc96_e2e, portas 3200, 3201 e 3202
bun run test:e2e:install                                             # Chromium (com --with-deps: pode pedir sudo)
bun run test:e2e                                                     # sobe os três apps, setup, specs, teardown
```

O `.env` é deste runner (`AGENTS.md`: um processo que abre o banco lê o próprio `.env`, de um `.env.example` commitado). Uma variável do shell vence o arquivo, então o CI passa os `E2E_*` no ambiente e não copia nada. Sem `--with-deps` (sem sudo), `bunx playwright install chromium` baixa só o navegador.

Um volume do Postgres criado antes do `init-roles.sql` não tem o `tc96_api`: rode `docker compose down -v` (apaga o banco de dev) ou aplique o script uma vez, `docker compose exec -T db psql -U postgres -f - < packages/infra/database/docker/init-roles.sql`. O global setup avisa quando o `tc96_api` não lê `users`.

## Comandos

| O quê | Comando |
| --- | --- |
| Instalar o navegador | `bun run test:e2e:install` |
| Rodar tudo | `bun run test:e2e` |
| Uma tag | `bun run test:e2e -- --grep @smoke` |
| Repetir, para caçar flake | `bun run test:e2e -- --repeat-each=3` |
| Um arquivo | `bun run test:e2e -- src/e2e/smoke/sign-in-page.e2e.ts` |
| UI mode | `bun run test:e2e -- --ui` (sem watch sob Bun: rode de novo à mão) |
| Ver o relatório | `bunx playwright show-report packages/tooling/e2e/playwright-report` |

Reaproveitar um servidor que já roda: fora do CI (`reuseExistingServer: !CI`), um app que já responde na porta e2e não sobe de novo. Deixe os três de pé num terminal com o mesmo env que o `src/web-servers.ts` passa (por exemplo, a api com `PORT=3201 DATABASE_URL=… WEB_URL=http://localhost:3200 bun run dev:api`) e rode a suíte em outro: ela pula o boot. Os servidores de dev (3000, 3001, 4000) não atrapalham, porque o e2e usa as próprias portas e o `astro dev` sobe com `--ignore-lock`.

## Como a suíte funciona

- **Banco:** `E2E_DATABASE_URL` (a api, como `tc96_api`: não é dono, a RLS vale) e `E2E_OWNER_URL` (o dono: cria, migra, trunca) apontam para o mesmo banco, cujo nome tem `e2e` como segmento (`tc96_e2e`). O `readE2eEnv` recusa o `tc96` de dev, qualquer outro nome e duas URLs com bancos diferentes, antes de abrir qualquer conexão.
- **Global setup:** cria o banco se falta (pelo banco `postgres` do cluster), roda `bun run --filter @tc96/database db:migrate` com `DATABASE_URL` do dono, trunca `users` com cascade e confere que o `tc96_api` lê `users` (o role vem do `init-roles.sql`, os grants da migration `0003_app_role`). O Playwright sobe os `webServer` antes do global setup; a api só abre conexão na primeira request, então o banco fica pronto a tempo.
- **Servidores:** a api com `bun run --filter @tc96/api dev` e `PORT`; o admin com `bun run --filter @tc96/admin dev -- --port 3202` (o `bun run --filter` repassa o argumento e o Vite fica com o último `--port`); a web com `bun --bun astro dev --port 3200 --ignore-lock` na pasta `apps/web`, porque o Astro transforma `--port` repetido numa lista e cai na 4321. O env de cada um vem do `src/web-servers.ts` e vence o `.env` do app; a api recebe `ADMIN_URL`, que uma api que não o lê descarta (`createEnv` só guarda as chaves do seu shape).
- **Sessão:** o projeto `setup` cria a conta pela api, entra pelo formulário da web (espera a hidratação da ilha, `hydrated(page)`), confere `GET /me` com o cookie e salva `.auth/user.json`; o projeto `chromium` parte dessa sessão. Um spec que precisa de visitante sem sessão usa `test.use({ storageState: { cookies: [], origins: [] } })`, como o smoke.
- **Dados:** um e-mail por teste (`uniqueEmail()`), e o spec remove o que criou com `cleanupUser(email)`, que roda `createDb` no próprio worker (sob Bun, sem processo filho). SQL cru fica fora dos specs.
- **Falhas:** trace (`retain-on-failure`) e screenshot (`only-on-failure`) em `test-results/`, relatório HTML em `playwright-report/`; os dois, e `.auth/`, estão no `.gitignore` do workspace. Um worker só: os specs dividem um banco e uma sessão.
- **Nomes:** `*.e2e.ts` em `src/e2e/**`. O `bun test` coleta `*.test.*` e `*.spec.*`, então um `*.spec.ts` cairia no `bun run test:tooling`; o `test/collect.test.ts` prova que nenhum `*.e2e.ts` é coletado. Em `src/`, o `@tc96/boundaries` confere os imports dos specs como os de qualquer runner.

## Limites do Bun (Playwright 1.65)

- Sem watch: o UI mode não roda de novo quando um arquivo muda, e `--only-changed` não segue imports.
- `--tsconfig` e as opções de JSX do `tsconfig.json` são ignorados; loaders ESM próprios não funcionam.
- Stack traces sem frames assíncronos, e os nomes da API perdem o prefixo da classe (`click`, não `locator.click`).
- O console de um teste não aparece no trace nem no UI mode.
- Mínimo `@playwright/test` 1.65.1: a 1.65.0 erra a coluna das localizações sob Bun 1.4.4+.

## Plano B

Se uma limitação do Bun travar a suíte (a aberta hoje é oven-sh/bun#28609, a resolução de `.esm.preflight` sob `bun --bun`), o recuo é o do lemind: o Playwright em Node (`playwright test`) e o banco, que é Bun SQL, alcançado por CLIs Bun em `src/cli/*.ts`, chamadas com `bun`. Trocar o runtime contraria a ADR-0008 e pede uma ADR nova, decidida pelo dono.
