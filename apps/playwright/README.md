# @tc96/playwright

A suíte de navegador do template (kind `runner`, privado): Playwright rodando sob Bun (`bun --bun --env-file=.env playwright test`), contra a api, a web e o admin de verdade, num banco só seu. Fica fora do `bun run check`; no CI roda só sob demanda (`.github/workflows/e2e.yml`).

```
playwright.config.ts      só monta o que está em src/ (o `.oxlintrc.json` não cobre arquivos de config)
src/
  env.ts                  readE2eEnv: o env do runner, que recusa o banco de dev
  database-guard.ts       assertE2eDatabase: pergunta ao servidor em que banco a conexão caiu
  e2e-database.ts         os passos destrutivos, cada um atrás da guarda: recreate, migrate, openE2eDatabase
  global-setup.ts         apaga e recria o banco e2e, roda o db:migrate nele
  web-servers.ts          api, web e admin nas portas e2e, cada um com o próprio env
  mailbox.ts              o outbox do log mailer da api (.mail/outbox.jsonl): MAIL_OUTBOX_FILE, resetMailbox, readMailbox
  fixtures.ts             test com env, db (createDb, sem processo filho), cleanupUser, createOrganization, findUser,
                          signUpThroughApi e verifyEmail; uniqueEmail, newAccount, waitForMail, hydrated (ilhas Astro),
                          reactHydrated (admin), recordNavigations, documentUrl e landedOn
  session-user.ts         o usuário da sessão salva e o caminho de .auth/user.json
  test-scope.ts           o escopo: uma pasta de src/, o filtro terminado em / e os indicadores do relatório JSON
  test-scope-cli.ts       bun run test:e2e:scope <escopo> [--deps] [--list]
  tasks/                  @tasks: as telas de tasks do admin, uma conta e uma organização novas por teste
    tasks-fixtures.ts     owner (dono de uma organização sem task), outsider (sem organização), createTask (pela api),
                          taskTitle (um título por teste)
    create-task.e2e.ts    o diálogo Nova task cria a task, que a lista mostra (TASKS-ADMIN-06)
    complete-task.e2e.ts  o status Concluído conclui a task (TASKS-ADMIN-07)
    open-task.e2e.ts      a prévia abre, e "Abrir a task" leva à tela dela (TASKS-ADMIN-10)
  users/                  @users: as telas de users do admin, uma conta e uma organização novas por teste
    users-fixtures.ts     owner (único membro de uma organização nova), outsider (sem organização)
    open-user.e2e.ts      o link abre a tela do membro (USERS-ADMIN-08)
    rename-user.e2e.ts    salvar o nome avisa, e a lista mostra o nome novo (USERS-ADMIN-07)
  organization/           @organization: o onboarding, a troca da organização ativa e o convite pelas telas
    onboarding.e2e.ts     sem organização, toda página privada leva ao onboarding, que cria a organização (ORG-ONBOARD-02 e 08)
    switch-organization.e2e.ts  a troca na barra lateral muda a lista de tasks (ORG-SWITCH-01)
    invitation.e2e.ts     convidar pelo admin, cadastrar e aceitar pelo link da web; um member sem o formulário (AUTH-INVITE-08, 10 e 11)
    workspaces.e2e.ts     um owner cria um workspace e põe um membro nele; o membro o vê sem controle (ORG-TEAMS-17)
  platform/               @platform: a tela do admin da plataforma
    ban-user.e2e.ts       banir encerra a sessão e recusa o login até desbanir; um owner vê "Sem permissão" (AUTHZ-PLATFORM-15 e 16)
  auth.setup.e2e.ts       projeto setup: cria a conta e a organização dela pela api, entra pela web, salva .auth/user.json
  auth.teardown.e2e.ts    teardown do setup: remove o usuário da sessão
  smoke/                  @smoke: a fiação de ponta a ponta
  auth/                   @auth: as jornadas de auth da #80 e a redefinição de senha da #71, um arquivo por jornada,
                          sobre os blocos Login6, Signup6, ForgotPassword6 e ResetPassword6 da web, com a volta à
                          página pedida pelo cookie de retorno do admin (e2e_return_to) e a navegação única depois de entrar (#93)
test/
  env.test.ts             o env recusa o DATABASE_URL de packages/infra/database/.env.example, ?database=/?dbname=,
                          nome com mais de 63 caracteres, URL que os dois drivers leem diferente, PGDATABASE e PGOPTIONS
  database-guard.test.ts  a checagem de current_database() recusa outro banco
  e2e-database.test.ts    cada passo destrutivo para antes de qualquer comando se a guarda recusa (cliente falso)
  fake-sql.ts             o cliente Bun SQL falso desses testes
  collect.test.ts         o bun test não coleta nenhum *.e2e.ts
  test-scope.test.ts      o mapa scopes.json, a derivação do escopo, o filtro que não pega vizinhos, o --deps e os indicadores
scopes.json               só os dependentes de cada escopo (o resto deriva do nome da pasta)
```

## Passos, num clone limpo

```sh
bun install
docker compose up -d --wait db                                       # Postgres; o init cria o role tc96_api
cp apps/playwright/.env.example apps/playwright/.env       # banco tc96_e2e, portas 3200, 3201 e 3202
bun run test:e2e:install                                             # Chromium (com --with-deps: pode pedir sudo)
bun run test:e2e                                                     # sobe os três apps, recria o banco, roda os specs
```

Cada execução apaga e recria o banco e2e (`drop database … with (force)`), então um `tc96_e2e` velho, de outro schema (como o da tentativa anterior ao template, PR #48), some na primeira execução. Se o drop falhar (outro dono, um Postgres sem `with (force)`), apague à mão e rode de novo:

```sh
docker compose exec -T db dropdb -U postgres --if-exists --force tc96_e2e
```

O `.env` é deste runner (`AGENTS.md`: um processo que abre o banco lê o próprio `.env`, de um `.env.example` commitado). Uma variável do shell vence o arquivo, então o CI passa os `E2E_*` no ambiente e não copia nada. Sem `--with-deps` (sem sudo), `bunx playwright install chromium` baixa só o navegador.

Um volume do Postgres criado antes do `init-roles.sql` não tem o `tc96_api`: rode `docker compose down -v` (apaga o banco de dev) ou aplique o script uma vez, `docker compose exec -T db psql -U postgres -f - < packages/infra/database/docker/init-roles.sql`. O global setup avisa quando o `tc96_api` não lê `users`.

## Comandos

| O quê | Comando |
| --- | --- |
| Instalar o navegador | `bun run test:e2e:install` |
| Rodar tudo | `bun run test:e2e` |
| Uma tag | `bun run test:e2e -- --grep @smoke` (ou `@auth`, `@tasks`, `@users`) |
| Repetir, para caçar flake | `bun run test:e2e -- --repeat-each=3` |
| Uma capacidade | `bun run test:e2e -- src/tasks/` (a pasta termina em `/`; liste antes com `--list`) |
| Um arquivo | `bun run test:e2e -- src/smoke/sign-in-page.e2e.ts` |
| UI mode | `bun run test:e2e -- --ui` (sem watch sob Bun: rode de novo à mão) |
| Ver o relatório | `bunx playwright show-report apps/playwright/playwright-report` |
| Um escopo (uma pasta de `src`) | `bun run test:e2e:scope auth` |
| Um escopo e os dependentes dele | `bun run test:e2e:scope auth --deps` |
| Listar o que um escopo seleciona | `bun run test:e2e:scope auth --list` (não sobe servidor nem navegador) |

### Rodar por escopo

`bun run test:e2e:scope <escopo>` roda os specs de uma pasta de `src` enquanto ela está sendo escrita; a suíte inteira continua com `bun run test:e2e` e com o CI.

- O escopo é o nome da pasta, aninhada ou não (`auth`, ou `auth/<subpasta>` quando houver uma). O runner deriva o filtro `src/<escopo>/`, terminado em `/`, porque o Playwright lê o argumento como regex em qualquer ponto do caminho: sem a barra, `src/auth` pegaria também o `auth.setup.e2e.ts` e uma pasta vizinha `auth-admin/`.
- Roda o `bun fmt --check` da pasta e o Playwright com `--project=chromium --workers=1`; o projeto `setup` e o teardown dele entram sempre, então a coluna `files` do e2e conta dois arquivos a mais que a pasta.
- Uma pasta sem spec pula o passo e diz `no spec`: o Playwright nunca recebe um filtro vazio, que rodaria a suíte inteira.
- Imprime, por passo, tempo, arquivos, testes, aprovados, falhas e pulados, lidos do relatório JSON do Playwright (`PLAYWRIGHT_JSON_OUTPUT_FILE`), e guarda o relatório e a tabela fora do repositório (`$TC96_TEST_SCOPE_DIR`, ou `tc96-test-scope/` no diretório temporário). Sai com 1 quando um passo falha.
- `scopes.json` guarda só o que o nome da pasta não diz: os `dependents`, os escopos cujas jornadas passam por este em tempo de execução. O `--deps` os roda também, e os dependentes deles, parando num ciclo. Hoje o mapa está vazio. Declare um dependente só depois de ler o spec dele e achar a jornada que passa pelo escopo.
- Não há modo watch: o Playwright sob Bun não observa arquivos (veja o UI mode acima).
- Como o `bun run test:e2e`, precisa do `.env` da suíte e de nenhum outro e2e rodando na máquina: os dois dividem as portas e o banco `tc96_e2e`, que o global setup apaga.

Reaproveitar um servidor que já roda: fora do CI (`reuseExistingServer: !CI`), um app que já responde na porta e2e não sobe de novo. Deixe os três de pé num terminal com **todo** o env que o `src/web-servers.ts` passa a cada um, e rode a suíte em outro: ela pula o boot. Com os valores do `.env.example`, a api fica assim (o `src/web-servers.ts` é a fonte; confira lá antes de copiar):

```sh
NODE_ENV=test LOG_LEVEL=warn PORT=3201 \
  DATABASE_URL=postgres://tc96_api:tc96_api@localhost:5432/tc96_e2e \
  BETTER_AUTH_SECRET=e2e-only-secret-not-for-any-real-environment BETTER_AUTH_URL=http://localhost:3201 \
  WEB_URL=http://localhost:3200 ADMIN_URL=http://localhost:3202 \
  MAIL_OUTBOX_FILE=$PWD/apps/playwright/.mail/outbox.jsonl bun run dev:api
```

A web roda `bun --bun astro dev --port 3200 --ignore-lock` em `apps/web` com `PUBLIC_API_URL` e `PUBLIC_ADMIN_URL`; o admin, `bun run dev:admin -- --port 3202` com `API_URL`, `WEB_URL` e `ADMIN_URL`. Uma api reaproveitada em outro banco não passa despercebida: o setup confere, pelo `findUser`, que o sign-up dela caiu no banco e2e, e falha. Mas a linha do sign-up (`e2e+session@example.com`) fica no banco em que essa api escreve: apague-a lá, ou derrube a api e deixe o Playwright subir a dele. Os servidores de dev (3000, 3001, 4000) não atrapalham, porque o e2e usa as próprias portas e o `astro dev` sobe com `--ignore-lock`. O relatório HTML nunca abre sozinho, nem numa falha local: use `show-report`.

## Como a suíte funciona

- **Banco:** `E2E_DATABASE_URL` (a api, como `tc96_api`: não é dono, a RLS vale) e `E2E_OWNER_URL` (o dono: apaga, cria, migra) apontam para o mesmo banco, no mesmo host e porta, cujo nome tem `e2e` como segmento (`tc96_e2e`), com no máximo 63 caracteres: o Postgres trunca um identificador maior, com aspas ou sem, e `drop database "<63 caracteres>_e2e"` apagaria o banco dos 63 primeiros. O `readE2eEnv` recusa, antes de abrir qualquer conexão:
  - o `tc96` de dev, qualquer outro nome e duas URLs com bancos ou servidores diferentes;
  - um esquema que não seja `postgres:` ou `postgresql:`;
  - qualquer parâmetro de query além de `sslmode` (com um valor da libpq: `disable`, `allow`, `prefer`, `require`, `verify-ca`, `verify-full`): os drivers também leem o banco da query (o postgres.js manda `?database=` na mensagem de início, o Bun SQL lê `?dbname=` e acrescenta `?database=` depois da própria chave), e um `…/tc96_e2e?database=tc96` cairia no banco de dev;
  - uma URL que os dois drivers leem diferente (a guarda usa Bun SQL, a migration usa o postgres.js do drizzle-kit): `%` ou `..` no caminho (o postgres.js não decodifica o caminho), mais de um `@` ou uma `,` na autoridade (o postgres.js conectaria em outro host);
  - `PGDATABASE` ou `PGOPTIONS` com valor: o Bun SQL 1.4.4 usa o `PGDATABASE` no lugar do caminho da URL, e os dois drivers mandam o `PGOPTIONS` na conexão. Todo processo que o runner sobe (o `db:migrate` e os três apps) recebe os dois em branco, o que também impede o `.env` de um app de defini-los.

  Host IPv6 (`[::1]`) não é suportado: use `localhost` ou um IPv4.
- **Segunda linha:** antes de migrar, e antes de qualquer spec apagar dados, a conexão pergunta ao servidor `select current_database()` (`assertE2eDatabase`) e para se a resposta não for o banco e2e esperado. Os passos destrutivos ficam em `src/e2e-database.ts`, cada um atrás da guarda, e o `test/e2e-database.test.ts` prova, com um cliente falso, que nenhum roda um comando quando ela recusa.
- **Global setup:** apaga e recria o banco a cada execução (`drop database if exists … with (force)` e `create database`, pelo banco `postgres` do cluster), roda `bun run --filter @tc96/database db:migrate` com `DATABASE_URL` do dono (pelo drizzle-kit, num processo filho: o `@tc96/database` não exporta a pasta das migrations para rodá-las no mesmo cliente que a guarda conferiu) e confere que o `tc96_api` lê `users` (o role vem do `init-roles.sql`, os grants da migration `0003_app_role`). Recriar deixa a execução idempotente: nada vaza de uma para a outra (`users`, `organizations`, `verifications`), e um schema velho não engana o migrator, que pula sem aviso quando a última migration registrada é mais nova que as do repositório. Se o drop falhar, o erro diz como apagar à mão, como o de uma migration que falha. O Playwright sobe os `webServer` antes do global setup; a api só abre conexão na primeira request (e o `with (force)` derruba as de uma api reaproveitada, que reconecta), então o banco fica pronto a tempo.
- **Servidores:** a api com `bun run --filter @tc96/api dev` e `PORT`; o admin com `bun run --filter @tc96/admin dev -- --port 3202` (o `bun run --filter` repassa o argumento e o Vite fica com o último `--port`); a web com `bun --bun astro dev --port 3200 --ignore-lock` na pasta `apps/web`, porque o Astro transforma `--port` repetido numa lista e cai na 4321. O env de cada um vem do `src/web-servers.ts` e vence o `.env` do app; a api recebe `ADMIN_URL`, que uma api que não o lê descarta (`createEnv` só guarda as chaves do seu shape).
- **Sessão:** o projeto `setup` cria a conta pela api (`signUpThroughApi`, que confere com `findUser` que ela está no banco e2e e abre o link de verificação), cria pela api uma organização da qual ela vira dona (`createOrganization`: as rotas de users pedem a permissão `user:<ação>` na organização ativa, AUTHZ-01, e respondem 403 a quem não tem organização), entra pelo formulário da web (espera a hidratação da ilha, `hydrated(page)`; o login ativa a organização), confere que o admin mostra a lista de tasks, `GET /me` e `GET /users` com o cookie, e salva `.auth/user.json`; o projeto `chromium` parte dessa sessão. Um spec que precisa de visitante sem sessão usa `test.use({ storageState: { cookies: [], origins: [] } })`, como o smoke. Um `playwright.request.newContext()` criado dentro de um teste herda as opções `use` do projeto, a sessão salva inclusive: passe `storageState: { cookies: [], origins: [] }` para ter um cliente sem cookie (como o `auth/api-unauthenticated.e2e.ts`).
- **E-mail (AUTH-03):** com `NODE_ENV=test`, a api injeta o log mailer, que não manda nada e, com `MAIL_OUTBOX_FILE`, acrescenta cada mensagem como uma linha JSON ao `.mail/outbox.jsonl` deste workspace (`src/mailbox.ts`, no `.gitignore`); o global setup o esvazia junto com o banco. O `waitForMail(kind, email)` lê dali o link de verificação ou de reset, ou o convite, mais novo daquele e-mail, por até 5 s. Uma api reaproveitada sem `MAIL_OUTBOX_FILE` não escreve o arquivo, e o teste falha dizendo isso. Com o sender de verificação, o sign-up não abre sessão e o login responde 403 até o link ser aberto: o `signUpThroughApi` abre o link (`verifyEmail`) e deixa a conta verificada e com sessão; `{ verify: false }` a deixa sem verificar e sem sessão. Nenhuma rota de teste: o mailer só existe fora de produção, e o arquivo, só quando o runner passa a variável. A jornada 1 (`auth/sign-up.e2e.ts`) cria a conta pela web, para na tela "Confirme seu e-mail" sem navegar (o teste espera a leitura da sessão que o cliente faz depois do cadastro antes de conferir que nada navegou), vê o login recusado com `EMAIL_NOT_VERIFIED` e abre o link no navegador, que cai no admin (o `callbackURL`); a `auth/password-reset.e2e.ts` pede o link em `/forgot-password`, abre o de reset, define a senha nova, entra com ela e confere que a antiga falha, que a sessão aberta antes do reset caiu (`/me` responde 401) e que o link não vale de novo. Uma checagem de "nenhum e-mail" (`readMailbox()` sem mensagem para um endereço) só prova algo com um e-mail conhecido depois dela: peça um que chega, espere-o com `waitForMail` e só então leia o outbox, como o teste do e-mail sem conta faz; sozinha, ela passa mesmo se o sender ainda não rodou.
- **Dados:** um e-mail por teste (`uniqueEmail()`, ou `newAccount()` com nome, e-mail e senha), e o spec remove o que criou com `cleanupUser(email)` no `afterEach`, que roda `createDb` no próprio worker (sob Bun, sem processo filho) e apaga também as organizações do `createOrganization` (slug `e2e-<uuid>`) que ficaram sem membro. Uma conta que o teste não cria pela tela vem do `signUpThroughApi` (pelo `page.request`, o cookie da sessão cai no navegador). Uma conta nova não tem organização, e o admin mostra a ela "Sem permissão" (AUTHZ-01): a que precisa ver a lista de usuários ganha uma com `createOrganization(request)` (pela api, como dona), com o mesmo `request` do sign-up, ou o `page.request` depois do login. SQL cru fica fora dos specs.
- **Hidratação:** a web espera as ilhas Astro (`hydrated(page)`); o admin renderiza no servidor e não tem marcador, então o `reactHydrated(locator)` espera o React ligar o elemento que o teste vai clicar (um clique antes disso cai num botão sem handler).
- **Chegada:** depois de um clique que troca de app, `await landedOn(page).toMatch(adminUsersPage(env))` (ou `webSignInPage(env)`, ou `.toBe(url)`), que lê a URL do próprio documento (`documentUrl`) por até 15 s, o tempo de um servidor de dev compilar a página na primeira request. Nunca `page.waitForURL` nem `toHaveURL`: hoje a web navega duas vezes depois de entrar, a segunda aborta a primeira (`net::ERR_ABORTED`), o `waitForURL` falha nisso, e o `page.url()` do Playwright já ficou na página deixada com o admin na tela (uma vez em umas 30 chegadas). Quando a #93 for corrigida (a web navegando uma vez só, com o `fixme` dela ligado e verde), esta regra pode ser revista e o `toHaveURL` voltar.
- **Redirecionamento aberto:** para provar que nenhuma navegação sai dos três apps, registre os pedidos de navegação (`recordNavigations(page).requested`, que inclui os abortados), não o `framenavigated`: uma navegação para outro host que começa e é abortada por outra nunca faz commit. O `auth/admin-guard.e2e.ts` também aborta, por `context.route`, qualquer navegação para fora, para o teste falhar na asserção e não num erro de DNS.
- **Falhas:** trace (`retain-on-failure`) e screenshot (`only-on-failure`) em `test-results/`, relatório HTML em `playwright-report/`; os dois, e `.auth/`, estão no `.gitignore` do workspace. Um worker só: os specs dividem um banco e uma sessão.
- **Nomes:** `*.e2e.ts` em `src/<capacidade>/`, uma pasta por capacidade, como nos apps (o `testDir` é `src`). O setup e o teardown ficam na raiz de `src/`. O `bun test` coleta `*.test.*` e `*.spec.*`, então um `*.spec.ts` cairia no `bun run test:tooling`; o `test/collect.test.ts` prova que nenhum `*.e2e.ts` é coletado. Em `src/`, o `bun run lint` confere os imports dos specs como os de qualquer runner.

## Limites do Bun (Playwright 1.65)

- Sem watch: o UI mode não roda de novo quando um arquivo muda, e `--only-changed` não segue imports.
- `--tsconfig` e as opções de JSX do `tsconfig.json` são ignorados; loaders ESM próprios não funcionam.
- Stack traces sem frames assíncronos, e os nomes da API perdem o prefixo da classe (`click`, não `locator.click`).
- O console de um teste não aparece no trace nem no UI mode.
- Mínimo `@playwright/test` 1.65.1: a 1.65.0 erra a coluna das localizações sob Bun 1.4.4+.

Fora do Bun: o env de cada app vence o `.env` dele, mas uma chave que o `src/web-servers.ts` não passa ainda vem do `.env` do app (por exemplo, um `AUTH_COOKIE_DOMAIN` descomentado em `apps/api/.env`).

## Plano B

Se uma limitação do Bun travar a suíte (a aberta hoje é oven-sh/bun#28609, a resolução de `.esm.preflight` sob `bun --bun`), o recuo é o do lemind: o Playwright em Node (`playwright test`) e o banco, que é Bun SQL, alcançado por CLIs Bun em `src/cli/*.ts`, chamadas com `bun`. Trocar o runtime é uma decisão do dono.
