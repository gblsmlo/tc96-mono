# W4: Nota de entrega

Spec: [`W4-cross-origin.md`](W4-cross-origin.md). Critérios: R21 e R22 da issue #136 (F6, #142, com #158, #159 e #160). Cenários: [`test-cases/authentication/cross-origin.md`](../../../test-cases/authentication/cross-origin.md), AUTH-ORIGIN-01 a 22.

A branch `wave/w4-cross-origin` saiu de `origin/main` em `f1cdd06` (W1, W5, W2 e W3 mergeados).

## 1. Critérios

| ID | Onde | Como foi conferido |
| --- | --- | --- |
| W4-AC1 (R21) | `packages/auth/api/src/cross-origin-policy.ts:63-95` (`crossOriginPolicy`: `:75` o `Access-Control-Allow-Origin` só de uma origem da lista, `:79-87` o preflight respondido antes do roteamento); a lista é `allowedOriginsFrom` em `apps/api/src/auth-options.ts:71`, com `ADMIN_URL` obrigatório em `:50`; ligada em `apps/api/src/app.ts:55` e `apps/api/src/index.ts:21`; o `@elysiajs/cors` saiu de `apps/api/package.json` | `apps/api/test/cross-origin.test.ts:74` (AUTH-ORIGIN-01, 02, 07), `:90` (03), `:98` (05), `:107` (06); `packages/auth/api/test/cross-origin-policy.test.ts` (04, 08); `apps/api/test/auth-options.test.ts:58`, `:148` (09) |
| W4-AC2 (R22) | `cross-origin-policy.ts:88-91`: um método que não é leitura (`:32`) com `Origin` fora da lista responde 403 `FORBIDDEN_ORIGIN` em Problem Details (`forbiddenOriginProblem`, `:24-30`, com o código de `@tc96/auth-schemas/errors`); sem `Origin`, passa (Q10 da #136) | `apps/api/test/cross-origin.test.ts:115` (AUTH-ORIGIN-10), `:126` (11), `:138` (12), `:145` (13), `:152` (14), `:163` (15), `:181` (18), `:208` e `:216` (20); `packages/auth/api/test/cross-origin-policy.test.ts` (19, 21); a mensagem pt-BR de `FORBIDDEN_ORIGIN` já vinha da W3 (`packages/auth/actions/test/auth-messages.test.ts`) |
| W4-AC3 | A regra fica no `onRequest` (`cross-origin-policy.ts:69`), antes do roteamento: uma rota nova não declara nada | `apps/api/test/route-inventory.test.ts:71` percorre `app().routes` e manda `POST`, `PUT`, `PATCH` e `DELETE` de outra origem a cada uma (AUTH-ORIGIN-16); `:88` acrescenta uma rota depois de o app montado e prova o 403 sem o handler rodar (17) |
| W4-AC4 | A regra não lê env nem `NODE_ENV` | `apps/api/test/cross-origin.test.ts:195` afirma `NODE_ENV=test` (onde a checagem do Better Auth fica desligada) e a recusa no cadastro do Better Auth (AUTH-ORIGIN-22); todo o `cross-origin.test.ts` roda sob `bun test` |

Cada regra foi quebrada no código uma vez, com os testes rodados, e restaurada da cópia (o `bun run check` da seção 2 rodou depois da restauração):

| Quebra | Falharam |
| --- | --- |
| a mudança de outra origem passa (sem o 403) | 12 de 35 em `cross-origin-policy.test.ts`; 10 de 30 em `cross-origin`, `route-inventory` e `auth-options` da api (os 8 de "a mutation from a foreign Origin" e os 2 do inventário) |
| CORS para qualquer origem (`isAllowed` sem a lista) | 18 de 35 no pacote; 12 de 30 na api (os dois de CORS de outra origem, as recusas e o inventário) |
| a checagem pulada com `NODE_ENV=test` | 12 de 35 no pacote; 10 de 30 na api, entre eles "is refused with NODE_ENV=test…" |
| só `POST` conta como mudança (`PUT`, `PATCH`, `DELETE` como leitura) | 3 de 35 no pacote; "PATCH /tasks/:id…", "PATCH and DELETE /users/:id…" e "every route and every mutation method…" |
| uma mudança sem `Origin` recusada | 4 de 35 no pacote; "with no Origin, as the admin's server functions…" e "every other route answers 401…" (o inventário chama sem `Origin`), mais dois cuja preparação cria dados sem `Origin` |
| o preflight deixado ao roteamento | 2 de 35 no pacote; "a preflight from %s…" (web e admin), porque `ALL /api/auth/*` toma o `OPTIONS` |
| o admin fora da lista (`allowedOriginsFrom` só com `WEB_URL`) | "trusts the web and the admin…", "reduces each URL to its origin…" e o sign-out pelo admin com `NODE_ENV=development` |

## 2. Comandos rodados

Bun 1.4.6 na máquina (o `package.json` fixa `bun@1.4.5`). `TMPDIR` em `/home/gabs/.cache/w4-tmp`, porque o `/tmp` está quase cheio.

`bun install` (2,1 s), depois de mover `@tc96/auth-schemas` para `dependencies` do `@tc96/auth-api` e tirar `@elysiajs/cors` da api:

```
531 packages installed [2.07s]
```

Esse `bun install` rodou antes de o `@elysiajs/cors` sair do `package.json`, e o `bun.lock` commitado ficou com ele. O job `static` do CI do pull request falhou no `bun install --frozen-lockfile`:

```
error: lockfile had changes, but lockfile is frozen
```

Um `bun install` novo tirou a entrada (`1 package removed`), e o lockfile foi commitado à parte (`8056c83`). Depois:

```
bun install --frozen-lockfile
Checked 535 installs across 794 packages (no changes) [63.00ms]
```

Testes de escopo, durante o trabalho:

```
cd packages/auth/api && bun test ./test/cross-origin-policy.test.ts
 35 pass
 0 fail
Ran 35 tests across 1 file. [93.00ms]

cd packages/auth/api && bun test
 66 pass
 0 fail
Ran 66 tests across 5 files. [7.35s]

cd apps/api && bun test
 184 pass
 0 fail
Ran 184 tests across 16 files. [43.64s]

cd apps/api && bun test ./test/route-inventory.test.ts
 5 pass
 0 fail
Ran 5 tests across 1 file. [3.20s]

cd apps/api && bun test ./test/cross-origin.test.ts
 15 pass
 0 fail
Ran 15 tests across 1 file. [4.36s]
```

A primeira rodada de `entries.test.ts` falhou, porque o bundle passou a importar o código de erro da família, e o pino foi atualizado:

```
-   Expected  - 0
+   Received  + 1
[...]
+   "@tc96/auth-schemas/errors",
    "elysia",
[...]
(fail) entries of @tc96/auth-api > entry "." > the entry built for node > exports exactly its public API, every value defined, and imports only [elysia, zod]
```

`bun run check` (2 min 24 s; 30 workspaces, 1.465 testes, 0 falhas, 0 pulados). As duas primeiras rodadas falharam: sete arquivos sem formatar (`bun run format` resolveu) e um erro de tipo em `route-inventory.test.ts` (`testAllowedOrigins[0]` pode ser `undefined`; virou `testOrigins.web`):

```
@tc96/api:typecheck            | test/route-inventory.test.ts(105,19): error TS2769: No overload matches this call.
```

A rodada que passou:

```
All 972 files are formatted.
[...]
@tc96/auth-api test: Ran 66 tests across 5 files. [6.87s]
@tc96/api test: Ran 201 tests across 17 files. [47.03s]
@tc96/web test: Ran 114 tests across 12 files. [1.79s]
@tc96/admin test: Ran 123 tests across 19 files. [6.91s]
[...]
real	2m24.327s
EXIT=0
```

`bun run agent-docs:check`. A primeira rodada falhou: `apps/api/AGENTS.md` passou do teto de 500 palavras com a regra nova, que foi encurtada:

```
@tc96/agent-docs check: ceiling	apps/api/AGENTS.md	530	500
@tc96/agent-docs check: Exited with code 1
```

Depois:

```
@tc96/agent-docs check: ceiling	apps/api/AGENTS.md	481	500
@tc96/agent-docs check: overlap12_total	0
@tc96/agent-docs check: Exited with code 0
```

`bun run test:e2e` (2 min 41 s), num Postgres só desta execução (`docker compose -p w4-e2e up -d --wait db`, removido com o volume no fim), com o `apps/playwright/.env` posto pelo dono. O banco `tc96_e2e` vazio foi criado à mão antes (`createdb -U postgres tc96_e2e`), pelo defeito conhecido da seção 5:

```
@tc96/playwright e2e: Running 35 tests using 1 worker
[...]
@tc96/playwright e2e:   35 passed (2.7m)
@tc96/playwright e2e: Exited with code 0
```

A suíte prova que a web (login, cadastro, redefinição, tasks no navegador direto contra a api) e o admin (server functions sem `Origin`, sign-out com o `Origin` do admin) seguem funcionando através da regra.

## 3. Dependências adicionadas

Nenhuma. `@elysiajs/cors` saiu de `apps/api/package.json`. `@tc96/auth-api` passa `@tc96/auth-schemas` de `devDependencies` para `dependencies`, porque agora importa `FORBIDDEN_ORIGIN_CODE` de `@tc96/auth-schemas/errors` como valor.

## 4. Desvios

- O teste de aceite se chama `apps/api/test/cross-origin.test.ts`, não `cross-origin.acceptance.test.ts` como o plano da #142 sugeria: o repositório nomeia o arquivo pelo alvo, sem o sufixo, como a W2 e a W3 fizeram.
- A requisição sem `Origin` passa, como decidiu o dono na #136 (Q10 "não"). Isso não abre buraco para o navegador: ele manda `Origin` em toda requisição que não é `GET` nem `HEAD` (com `null` quando esconde a origem, e `null` é recusado). Quem chama sem `Origin` é um servidor, como as server functions do admin (`apps/admin/src/features/core/api/api-client.ts`), que repassam só o cookie do visitante.
- "Mudança" é todo método que não é `GET`, `HEAD` ou `OPTIONS`, não só `POST`, `PUT`, `PATCH` e `DELETE`: a rota `ALL /api/auth/*` aceita qualquer método.
- Todo preflight é respondido pela regra no `onRequest`, como o `@elysiajs/cors` fazia; `OPTIONS /` e `OPTIONS /*` continuam declarados, e o inventário os mantém como públicos.
- A lista recusa na construção uma entrada que não é uma origem http(s) exata (caminho, barra no fim, `*`): um erro de configuração quebra o boot em vez de não casar nunca.
- Os textos dos cenários AUTH-ORIGIN-01 a 22 não existiam no repositório (a issue só cita os IDs). Foram escritos a partir do "Done when" da R21 e da R22.
- Nenhum spec de navegador novo: o que o navegador faz com a falta de cabeçalho de CORS é dele, e a api é provada pelos cabeçalhos. A lacuna está em `test-cases/authentication/cross-origin.md`.
- `docs/ENV.md`, citado pelo plano da #159, não existe; a variável está documentada em `apps/api/README.md` (seção "Origens") e no `apiAuthEnv`.
- `apps/api/.env.example` não foi lido nem alterado: uma regra de permissão da máquina bloqueia o acesso aos `.env.example`. Ver seção 5.
- O status da spec continua `Draft`: o implementador não muda a spec; a ordem de construir veio do dono, pela sessão que abriu esta.

## 5. Itens abertos

- `apps/api/.env.example` precisa ter `ADMIN_URL` (agora obrigatório): não foi conferido, pela regra de permissão acima. O `docker-compose.yml` e o `webServers` do Playwright já passam `ADMIN_URL` à api.
- Num Postgres novo, `bun run test:e2e` não sobe: a api consulta o banco `tc96_e2e` no boot, antes de o global setup criá-lo (defeito da W5, fora desta wave); contorno: `createdb tc96_e2e` uma vez.
- O `Access-Control-Allow-Headers` do preflight devolve os cabeçalhos que a origem permitida pediu, como o `@elysiajs/cors` fazia por padrão. Inferência: isso basta, porque só a web e o admin recebem a resposta, e eles não pedem nada fora do comum.

## 6. O que um projeto perde

Um projeto nascido antes desta wave:

- responde CORS só à web, e o admin no navegador não recebe CORS da api: faltam `crossOriginPolicy`, `forbiddenOriginProblem` e `forbiddenOriginProblemSchema` em `@tc96/auth-api` (`packages/auth/api/src/cross-origin-policy.ts`, exportado pelo `src/index.ts`, com `@tc96/auth-schemas` em `dependencies`), e o `createApiApp` usando a regra no lugar do `@elysiajs/cors`, com `allowedOrigins` obrigatório (`apps/api/src/app.ts`, `apps/api/src/index.ts`; tirar `@elysiajs/cors` do `package.json` e rodar `bun install`);
- aceita uma mudança de qualquer origem nas rotas próprias da api, e nas do Better Auth quando `NODE_ENV=test`: falta a mesma regra;
- tem `ADMIN_URL` opcional: falta torná-lo obrigatório em `apiAuthEnv` e a função `allowedOriginsFrom` em `apps/api/src/auth-options.ts`, que alimenta o `trustedOrigins` do Better Auth e a regra; todo deploy precisa definir `ADMIN_URL`, e o `.env.example` da api também;
- não tem as provas e os cenários: `packages/auth/api/test/cross-origin-policy.test.ts`, `apps/api/test/cross-origin.test.ts`, o bloco "the Origin check" de `apps/api/test/route-inventory.test.ts`, `testOrigins` e `testAllowedOrigins` em `apps/api/test/test-auth.ts` (com cada `createApiApp` dos testes passando `allowedOrigins`), os pinos novos em `packages/auth/api/test/entries.test.ts`, e `test-cases/authentication/cross-origin.md`.

Fora desta wave e intocados: os cabeçalhos de segurança dos apps (CSP, HSTS: W11); as origens de um terceiro app (o projeto decide quando tiver um); o defeito do banco `tc96_e2e` no e2e.
