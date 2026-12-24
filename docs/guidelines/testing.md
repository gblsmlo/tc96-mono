# Testing

Este documento é a fonte das regras de teste: onde cada um mora, o que prova, como se escreve, o que rodar e como conferir a prova. Os cenários, com o que precisa ser verdade, ficam em [`test-cases/`](../../test-cases/README.md). A arquitetura que os testes seguem está em [`ARCHITECTURE.md`](../architecture/overview.md). O [`AGENTS.md`](../../AGENTS.md) só aponta para cá.

A regra que atravessa todas as camadas: **cada coisa é testada onde mora, e um teste falha se a regra que ele afirma for falsa.** Uma regra de negócio se prova no domínio; o SQL, na infra; o status HTTP, no app. A camada é a mais baixa que consegue provar a regra. Uma regra sobre dados é integração; só o que precisa de um navegador de verdade (foco, navegação, sessão entre apps) é e2e. Um clique no admin não tem prova abaixo do navegador: vira spec de navegador ou lacuna em `test-cases/`, nunca um teste de render que passa.

## Sumário

1. [Onde cada teste mora](#1-onde-cada-teste-mora)
2. [Domínio](#2-domínio)
3. [Infra](#3-infra)
4. [Apps](#4-apps)
5. [Alvo de um teste](#5-alvo-de-um-teste)
6. [Testes de regressão](#6-testes-de-regressão)
7. [Specs de navegador](#7-specs-de-navegador)
8. [O que rodar](#8-o-que-rodar)
9. [Como conferir uma prova](#9-como-conferir-uma-prova)
10. [Regras de escrita](#10-regras-de-escrita)

---

## 1. Onde cada teste mora

| Camada | Onde | Sem |
| --- | --- | --- |
| Domínio | `packages/core/<capacidade>/test/` | banco, rede |
| Store | `packages/infra/database/test/stores/` | um Postgres de verdade (PGlite no lugar) |
| Api | `apps/api/test/*.test.ts` | rede |
| Admin, requisição | `apps/admin/test/auth-request.test.ts` | uma api rodando |
| Admin, chamadas à api | `apps/admin/test/<capacidade>.test.ts` | uma api rodando |
| Admin, opções de query | `apps/admin/test/<capacidade>-lib.test.ts` | rede |
| Admin, páginas | `apps/admin/test/pages.test.tsx` | DOM (o admin não tem preload de DOM) |
| Web | `apps/web/test/*.test.tsx` | navegador |
| Navegador | `apps/playwright/src/<capacidade>/*.e2e.ts` | dublês |

O que cada arquivo prova está nas seções 2 a 4 e na 7. A célula Proof de um cenário está na seção 9.

A coluna de camada de um cenário usa três nomes. `unit` é uma função pura (a guarda, a leitura do 403, o cookie), sem rede, banco nem DOM. `integration` é uma peça com o vizinho trocado por um dublê, ou montada de verdade (a server function com `fetch` falso, a página no router, a rota da api sobre PGlite), sem navegador. `e2e` é a jornada, sem dublês.

O `bun test` lê o `bunfig.toml` do diretório de onde roda, então o DOM chega só aos workspaces que renderizam: `hooks`, `forms` e a web (as páginas de auth, `apps/web/test/auth-pages.test.tsx`) precarregam `@tc96/test-kit/happy-dom` e `@tc96/test-kit/testing-library` do próprio `bunfig.toml`. Um app não declara plataforma, então o `.oxlintrc.json` permite. Os pacotes sem entrada de navegador testam sem DOM.

As regras de hooks não têm linter (o `bun run lint` não as carrega): o preload `@tc96/test-kit/testing-library` chama `configure({ reactStrictMode: true })`, então cada `render` e `renderHook` de `hooks`, `forms` e da web roda sob `<StrictMode>` (o componente renderiza duas vezes, cada efeito roda setup, limpeza, setup). Um render impuro ou um efeito sem a limpeza correspondente roda duas vezes e falha o teste que afirma o efeito externo (a contagem exata de chamadas, os listeners que sobraram, o que foi escrito); um teste que não afirma isso ainda passa. `test/strict-mode.test.tsx` nos dois pacotes prova que o wrapper está ligado. Um efeito que toca um sistema externo cancela ou desfaz no cleanup (como `useRedirectSignedIn`), e o teste afirma esse sistema. Tirar uma chamada do modo com `reactStrictMode: false` só com um comentário que diga por quê. Um Hook depois de um return antecipado, uma dependência de efeito faltando, e todo hook do admin e da web fora das páginas de auth (que não têm teste de render) ainda só aparecem na revisão. Um teste da web espera uma tarefa (`setTimeout(…, 0)`) antes de contar os redirects de `useRedirectSignedIn`.

## 2. Domínio

**Os testes do domínio rodam sem banco, sobre uma porta em memória que grava as chamadas.**

O domínio não conhece tabela nem SQL, então o teste dele também não conhece. A porta em memória implementa a mesma interface que o store implementa na infra e anota cada chamada, em ordem (`begin`, `lock 1 2,3`, `renameMember id,name,organizationId`, `commit`). Com isso, o teste lê o que chegou à porta e quando:

- o lock vem antes da escrita, e a regra lê o que foi travado;
- uma recusa do negócio não escreve nada;
- toda escrita acontece dentro de `transaction`, e uma transação que lança é desfeita;
- só os campos nomeados chegam à porta: um campo posto em runtime nunca a alcança.

| Arquivo | O que prova |
| --- | --- |
| `test/contract.test.ts` | o que cada schema aceita e recusa, sozinho |
| `test/public-fields.test.ts` | a lista de campos públicos da resposta, fixada |
| `test/rules.test.ts` | as regras puras: dados entram, decisão sai |
| `test/use-cases.test.ts` | os casos de uso sobre a porta em memória |
| `test/memory-gateway.ts` | a porta em memória (em `@tc96/users`; um domínio pequeno a escreve dentro do próprio teste, como `@tc96/tasks`) |

Um teste de domínio nunca importa `@tc96/database`, nem como tipo: o `bun run lint` recusa a aresta, e o grafo de dependências ficaria com ciclo.

## 3. Infra

Os testes dos stores rodam sobre um Postgres em memória (PGlite), montado com as migrations reais por `createTestDb()` de `@tc96/database/testing`. Eles chamam os **casos de uso reais** do domínio por cima do store, então provam o SQL com as regras de verdade.

| Arquivo | O que prova |
| --- | --- |
| `test/stores/users.test.ts` | o e-mail único, o escopo da organização e as regras de dono, como o banco responde; e o `for update` em ordem estável, pelo SQL capturado (o PGlite tem uma conexão só, então não dá para provar o lock com duas transações) |
| `test/stores/tasks.test.ts` | o escopo da organização como o role da aplicação (`createTestDb({ role: APP_ROLE })`), com a política RLS valendo: uma escrita para outra organização é recusada, e fora de `withOrganization` nada aparece |
| `test/contracts.test.ts` | o contrato escrito à mão de cada domínio contra a tabela: chave, tipo, nulidade, e as colunas deixadas de fora |
| `test/tenancy.test.ts` | toda tabela de negócio é de tenant e isolada, salvo a lista com motivo |
| `test/drift.test.ts` | o schema não mudou sem `db:generate` |
| `test/seed.test.ts` | o seed cabe na tabela e passa no contrato do domínio |

## 4. Apps

- **api:** o app inteiro roda em processo, sobre PGlite, com uma sessão real do Better Auth, chamado pelo Eden, o mesmo client que o admin usa. Os testes provam o status de cada rota por papel e por organização. O `route-inventory.test.ts` prova que toda rota exige sessão, salvo a lista pública. A guarda do router do admin não é a segurança: a autorização de verdade é da api, e cada regra de permissão tem prova na api além da prova da tela.
- **admin:** as funções que chamam a api (`functions/<capacidade>.server.ts`) rodam dentro de uma requisição de um visitante com sessão, com o client real da api e a resposta da api simulada por um spy no `fetch`. Os testes provam o que cada uma devolve no sucesso, no 403 (`Forbidden`), no 404 e numa falha (qualquer outro status lança), dentro de `inRequest(visitorRequest(cookie))`.
  - O que uma `.server.ts` lê da requisição ou grava num header de resposta é `test/auth-request.test.ts`, com `respondIn(request, run)` de `test/start-request.ts`.
  - Cada **página** é testada uma vez por estado (`test/pages.test.tsx`): a lista, a vazia, a task ou o usuário, não encontrado, o 403 com o motivo, a falha. O admin não tem DOM nos testes, então a página é renderizada em HTML (`renderToStaticMarkup`) dentro de um router vazio e de um `QueryClientProvider`, que os links, o "Tentar de novo" e os formulários pedem; os dados entram por prop, como a página de rota os entrega. A página de rota, que lê o router e o cache, é provada pela jornada. A integração do admin não clica: um handler de evento (o "Tentar de novo", o "Sair", a caixa de concluir) só é provado no navegador, ou depois que o admin ganhar o preload de DOM.
  - As **opções de query e de mutation** de uma capacidade são testadas sem rede (`test/<capacidade>-lib.test.ts`): a chave de cada leitura carrega o que muda a resposta, e o `onSuccess` de cada escrita, chamado com um `QueryClient` observado, invalida as leituras da capacidade quando a mudança foi salva e nada numa recusa.
- **web e as famílias que renderizam** (`hooks`): cada página é testada uma vez por estado, com a api simulada por um spy no `fetch` que guarda as tasks e grava cada pedido (`test/tasks-pages.test.tsx`): a lista, nenhuma task ainda, cada falha (sem sessão, sem organização, a api fora), e o que um componente posta no layout. O modo estrito é o da seção 1.
  - O **layout** é testado com o store que ele provê (`test/page-layout.test.tsx`): o aviso que um componente posta aparece e some, dois layouts não dividem o store, sob um `PageProvider` o aviso sobrevive quando um layout toma o lugar de outro, e o hook lança fora do layout.
- **`@tc96/ui`:** o pacote não declara entrada de navegador, então não tem DOM nos testes. O store do `PageLayout` compartilhado é testado nele, sozinho (`test/page-store.test.ts`); a interação do layout é provada onde um app o renderiza, no teste de layout da web.

## 5. Alvo de um teste

O alvo é a unidade que o teste exercita, e ele é sempre exercitado **pela porta pública** dessa unidade, do jeito que o código de verdade a chama. O teste prova o comportamento que a unidade promete, não como ela o implementa por dentro. Por isso uma refatoração que mantém o comportamento não quebra teste nenhum.

| Camada | Alvo | Exercitado por |
| --- | --- | --- |
| Domínio | uma regra, um caso de uso, um schema do contrato | os exports de `src/index.ts`, com a porta em memória |
| Infra | um store | os casos de uso reais do domínio por cima dele, sobre PGlite |
| api | uma rota | HTTP pelo Eden ou `app.handle(new Request(...))`, com sessão real |
| admin | uma server function | a função exportada, dentro de uma requisição com sessão, com o `fetch` da api simulado |
| admin | as opções de query e de mutation de uma capacidade | a chave e o `onSuccess` exportados, com um `QueryClient` observado |
| web | uma página ou um componente de uma feature | o componente renderizado pelo Testing Library, com o `fetch` da api simulado |
| Navegador | uma jornada de quem usa o produto | o Playwright, no app inteiro de pé |

- **Um alvo por arquivo.** O arquivo leva o nome do alvo (`rules.test.ts`, `stores/tasks.test.ts`, `tasks.test.ts` da api) e fica em `test/` do workspace que o alvo mora.
- **O teste não alcança o privado de outra unidade.** Um teste de `@tc96/tasks` não importa um arquivo de `@tc96/database`. Dentro de um app, um teste pode importar um arquivo privado de uma feature do próprio app, para testá-lo sozinho.
- **A asserção é sobre o que a porta devolve ou o que ela causa:** o valor, o status, o que chegou à porta em memória, a linha no banco, o texto na tela. Nunca sobre uma variável interna.

## 6. Testes de regressão

Um teste de regressão prova que um defeito corrigido não volta.

1. **O teste vem antes da correção.** Ele reproduz o defeito e falha pelo motivo certo; só depois a correção o faz passar. Um teste escrito depois da correção pode passar por acaso e nunca ter provado nada.
2. **Ele mora na camada onde o defeito mora**, não onde ele apareceu. Uma regra de dono errada se prova em `rules.test.ts`, mesmo que o sintoma tenha sido um 200 na api. Uma query que vazava outra organização, no teste do store. Um status errado, no teste da rota. Uma tela que não mostrava o erro, no teste da página.
3. **O nome diz o comportamento, não o defeito:** "a remoção do último dono é recusada", não "fix do bug do último dono". A issue pode ser citada pelo número, que não muda.
4. **Ele entra no mesmo pull request da correção**, e o CI passa a rodá-lo para sempre.
5. **Uma jornada que só quebra no navegador** ganha um teste e2e com a tag `@regression`, além do teste da camada, quando houver um.

## 7. Specs de navegador

- A suíte é `bun run test:e2e` (`@tc96/playwright` em `apps/playwright`: Playwright sob o Bun, `bun --bun --env-file=.env playwright test`, no banco `tc96_e2e` e nas portas 3200, 3201 e 3202; o README dela tem os passos). Não faz parte do `bun run check`. O CI roda só sob demanda (`.github/workflows/e2e.yml`: `workflow_dispatch` ou o label `e2e`). Um spec é `src/<capacidade>/*.e2e.ts`, nunca `*.spec.ts` (que o `bun test` coleta), com tag (`@smoke`, `@auth`, `@tasks`, `@users`, `@organization`, `@platform`), um e-mail único por teste e os dados removidos pelas fixtures (`cleanupUser`), nunca SQL cru. Enquanto se escrevem os specs de uma pasta, rode `bun run test:e2e:scope <pasta sob src>` da raiz (`--deps` soma os dependentes que `apps/playwright/scopes.json` declara, `--list` lista sem servidor): imprime tempo, arquivos, testes, aprovados, falhas e pulados por passo, e não substitui `bun run test:e2e`.
- Uma pasta por capacidade, com o nome dos apps (`src/auth/`, `src/tasks/`), e `src/smoke/` para a lista curta; os projetos `setup` e `teardown` ficam na raiz de `src/`. `playwright.config.ts` tem `testDir: 'src'`.
- As fixtures da capacidade ficam ao lado dos specs em `src/<capacidade>/<capacidade>-fixtures.ts`, estendendo `test` de `src/fixtures.ts`: uma conta por teste (`owner`, autenticada com uma organização nova; `outsider`, sem nenhuma), os dados criados pela api (`createTask`), tudo removido depois do teste. Um spec com a própria conta começa deslogado: `test.use({ storageState: { cookies: [], origins: [] } })`.
- Espere a hidratação antes do primeiro clique: `reactHydrated(locator)` no admin, `hydrated(page)` na web. Depois de um clique que troca de app, `await landedOn(page)`; nunca `waitForURL` nem `toHaveURL` (`apps/playwright/README.md`).
- Cada teste leva a tag da capacidade (`@auth`, `@tasks`, `@users`, `@organization`, `@platform`), `@regression` para a jornada de um defeito corrigido, `@smoke` para a lista curta.

## 8. O que rodar

Durante o trabalho, rode o menor conjunto que cobre a mudança. Antes do pull request, rode `bun run test:changed`; a suíte inteira é do CI. O pull request diz o que rodou: do `test:changed`, as tarefas, o tempo e o que ele deixou para o CI; de uma suíte rodada à parte, também arquivos, testes, aprovados, falhas e pulados.

| Você mudou | Rode |
| --- | --- |
| uma regra ou um caso de uso de um domínio | o domínio; a infra (`stores/` com os casos de uso reais); a api |
| o contrato de um domínio | o domínio; a infra (`contracts.test.ts`); a api; o admin e a web, se eles validam com o contrato |
| um store ou uma tabela | a infra (com `bun run db:generate` antes, se a tabela mudou); a api |
| uma rota ou um módulo da api | a api; o admin e a web, que chamam a rota |
| uma página, um layout ou uma feature da web ou do admin | o app |
| um `package.json`, um import entre workspaces, um arquivo movido | `bun run lint` e `bun run test:tooling` |
| a matriz de permissões | `@tc96/auth-schemas`, `@tc96/auth-config` e a api |

| Para rodar | Comando |
| --- | --- |
| um workspace | `bun run --filter '@tc96/<nome>' test` |
| um workspace e os que dependem dele | `bun run --filter '...@tc96/<nome>' test` |
| de dentro do workspace, a suíte dele | `bun test` |
| um arquivo | `bun test ./test/<arquivo>.test.ts`, um ou mais, com `./` |
| testes pelo nome | `bun test -t "<parte do nome>"` |
| só o que a mudança toca, antes do pull request | `bun run test:changed` |
| a suíte de navegador por tag | `bun run test:e2e -- --grep @smoke` (ou `@auth`, `@tasks`, `@users`, `@organization`, `@platform`, `@regression`) |
| tudo, só quando alguém pede | `bun run check` |

- `bun run test` roda `bun test` em todo workspace fora de `packages/tooling/*` (`apps/playwright` entra: o `test/` dela prova a fiação da suíte, nunca um navegador). `bun run test:tooling` roda `packages/tooling/*`, os kits e os runners. Ele faz parte do `bun run check`.
- `bun run test:changed` roda, pelo moon, o `test` e o `typecheck` dos workspaces mudados desde o merge base com `origin/main` (o que não foi commitado e os arquivos novos entram), dos que declaram um deles diretamente e dos que declaram o caminho mudado como entrada no `moon.yml`. Um arquivo fora de todo workspace (o `bun.lock`, uma config da raiz, um cenário) não aumenta o escopo: o comando o nomeia como deixado para o CI, junto com os dependentes indiretos, que só o CI roda. Um documento fora de workspace não testa nada. Sem o merge base, ele falha. O hook de push roda o mesmo comando, pelo nome `ci:affected`.
- Não use `bun test --changed` entre workspaces: o grafo de import perde um import pelo nome do pacote.
- O `bun test` casa uma palavra solta por substring. Passe `./test/<arquivo>.test.ts`. Um filtro que não acha nada sai com `had no matches`. `bun test` sem filtro roda o workspace inteiro.
- O Playwright lê o filtro como regex sobre o caminho: termine a pasta com `/` e liste antes de rodar, `bun --bun --env-file=.env.example playwright test --list src/<capacidade>/`. Rodar precisa do Postgres (`docker compose up -d --wait db`), do `apps/playwright/.env` da suíte e dos três apps, que o Playwright sobe. Sem o `.env`, o `playwright.config.ts` para em `Invalid environment: E2E_DATABASE_URL, E2E_OWNER_URL, E2E_BETTER_AUTH_SECRET`. Para só listar, `--env-file=.env.example` basta. O arquivo nasce pelo [Env, seção 2](env.md#2-como-os-arquivos-nascem).
- Um processo de teste por vez, no máximo dois workers. A suíte de navegador usa um worker, porque os specs dividem um banco e uma sessão salva.
- O `bun test` não checa tipos. `bun run typecheck` (`tsc --noEmit` em todo workspace; a web roda `astro sync` antes, então arquivos `.astro` não entram na checagem de tipos) é um passo à parte.
- **Nenhum `test.only` vai para o commit:** ele faz o resto do arquivo passar sem rodar.
- **Um `test.skip` precisa de um comentário com o motivo e a issue que o reabre.**

## 9. Como conferir uma prova

- Um teste prova uma regra só se falha quando a regra é falsa. Antes de dar a prova por feita, quebre a regra no código (tire a invalidação, devolva o status errado), rode o teste, veja ele falhar e restaure o código.
- Um teste que prova um cenário de `test-cases/` é nomeado na célula Proof, como `<caminho>::<nome do teste>`. Um cenário sem prova fica em `## Lacunas`, com quem decide. Um ID de cenário nunca é renumerado nem reusado.
- Corrija erro de formato, tipo ou teste até `bun run format:check`, `bun run lint` e `bun run test:changed` ficarem verdes, e acrescente ou atualize testes do código que você muda, mesmo que ninguém tenha pedido.

## 10. Regras de escrita

- O teste fica em `test/` do workspace que ele prova. Dois arquivos de `test/` com o mesmo conteúdo são recusados: um helper compartilhado vai para um kit.
- O teste não lê o `.env` de quem o roda. Como o `bun test` carrega os arquivos e o que o teste passa ao `createEnv` está no [Env, seção 5](env.md#5-testes).
