# Testes do tc96-mono

Este documento define onde cada teste mora e o que ele prova, camada por camada. Os comandos, os preloads e o portão do CI ficam no [`AGENTS.md`](../AGENTS.md), seção "Tests". A arquitetura que os testes seguem está em [`ARCHITECTURE.md`](ARCHITECTURE.md).

A regra que atravessa todas as camadas: **cada coisa é testada onde mora, e um teste falha se a regra que ele afirma for falsa.** Uma regra de negócio se prova no domínio; o SQL, na infra; o status HTTP, no app.

## Domínio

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

Um teste de domínio nunca importa `@tc96/database`, nem como tipo: o `@tc96/boundaries` recusa a aresta, e o grafo de dependências ficaria com ciclo.

## Infra

Os testes dos stores rodam sobre um Postgres em memória (PGlite), montado com as migrations reais por `createTestDb()` de `@tc96/database/testing`. Eles chamam os **casos de uso reais** do domínio por cima do store, então provam o SQL com as regras de verdade.

| Arquivo | O que prova |
| --- | --- |
| `test/stores/users.test.ts` | o e-mail único, o escopo da organização e as regras de dono, como o banco responde; e o `for update` em ordem estável, pelo SQL capturado (o PGlite tem uma conexão só, então não dá para provar o lock com duas transações) |
| `test/stores/tasks.test.ts` | o escopo da organização como o role da aplicação (`createTestDb({ role: APP_ROLE })`), com a política RLS valendo: uma escrita para outra organização é recusada, e fora de `withOrganization` nada aparece |
| `test/contracts.test.ts` | o contrato escrito à mão de cada domínio contra a tabela: chave, tipo, nulidade, e as colunas deixadas de fora |
| `test/tenancy.test.ts` | toda tabela de negócio é de tenant e isolada, salvo a lista com motivo |
| `test/drift.test.ts` | o schema não mudou sem `db:generate` |
| `test/seed.test.ts` | o seed cabe na tabela e passa no contrato do domínio |

## Apps

- **api:** o app inteiro roda em processo, sobre PGlite, com uma sessão real do Better Auth, chamado pelo Eden, o mesmo client que o admin usa. Os testes provam o status de cada rota por papel e por organização. O `route-inventory.test.ts` prova que toda rota exige sessão, salvo a lista pública.
- **admin:** as funções que chamam a api (`api/` em users, `functions/tasks.server.ts` em tasks) rodam dentro de uma requisição de um visitante com sessão, com o client real da api e a resposta da api simulada por um spy no `fetch`. Os testes provam o que cada uma devolve no sucesso, no 403, no 404 e numa falha.
  - Cada **página** é testada uma vez por estado (`test/pages.test.tsx`): a lista, a vazia, a task ou o usuário, não encontrado, o 403 com o motivo, a falha. O admin não tem DOM nos testes, então a página é renderizada em HTML (`renderToStaticMarkup`) dentro de um router vazio e de um `QueryClientProvider`, que os links, o "Tentar de novo" e os formulários pedem; os dados entram por prop, como a página de rota os entrega. A página de rota, que lê o router e o cache, é provada pela jornada.
  - As **opções de query e de mutation** de uma capacidade são testadas sem rede (`test/tasks-lib.test.ts`): a chave de cada leitura carrega o que muda a resposta, e o `onSuccess` de cada escrita, chamado com um `QueryClient` observado, invalida as leituras quando a mudança foi salva e nada numa recusa.
- **web e as famílias que renderizam** (`hooks`): rodam com Testing Library sob `<StrictMode>`, que renderiza duas vezes e roda cada efeito duas vezes. Um efeito sem limpeza falha o teste que olha o efeito externo dele.
  - Cada **página** é testada uma vez por estado, com a api simulada por um spy no `fetch` que guarda as tasks e grava cada pedido (`test/tasks-pages.test.tsx`): a lista, nenhuma task ainda, cada falha (sem sessão, sem organização, a api fora), e o que um componente posta no layout.
  - O **layout** é testado com o store que ele provê (`test/workspace-layout.test.tsx`): o aviso que um componente posta aparece e some, dois layouts não dividem o store, sob um `WorkspaceProvider` o aviso sobrevive quando um layout toma o lugar de outro, e o hook lança fora do layout.
- **`@tc96/ui`:** o pacote não declara entrada de navegador, então não tem DOM nos testes. O store do `WorkspaceLayout` compartilhado é testado nele, sozinho (`test/workspace-store.test.ts`); a interação do layout é provada onde um app o renderiza, no teste de layout da web.

## Alvo de um teste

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

## Testes de regressão

Um teste de regressão prova que um defeito corrigido não volta.

1. **O teste vem antes da correção.** Ele reproduz o defeito e falha pelo motivo certo; só depois a correção o faz passar. Um teste escrito depois da correção pode passar por acaso e nunca ter provado nada.
2. **Ele mora na camada onde o defeito mora**, não onde ele apareceu. Uma regra de dono errada se prova em `rules.test.ts`, mesmo que o sintoma tenha sido um 200 na api. Uma query que vazava outra organização, no teste do store. Um status errado, no teste da rota. Uma tela que não mostrava o erro, no teste da página.
3. **O nome diz o comportamento, não o defeito:** "a remoção do último dono é recusada", não "fix do bug do último dono". A issue ou a spec pode ser citada pelo número (`#94`, `AUTHZ-01`), que não muda.
4. **Ele entra no mesmo pull request da correção**, e o `bun run check` passa a rodá-lo para sempre. A suíte inteira é a rede de regressão: cada teste que existe protege um comportamento que alguém decidiu.
5. **Uma jornada que só quebra no navegador** ganha um teste e2e com a tag `@regression`, além do teste da camada, quando houver um.

## Seleção: o que rodar

Durante o trabalho, rode o menor conjunto que cobre a mudança. Antes do pull request, rode tudo: `bun run check`.

| Você mudou | Rode |
| --- | --- |
| uma regra ou um caso de uso de um domínio | o domínio; a infra (`stores/` com os casos de uso reais); a api |
| o contrato de um domínio | o domínio; a infra (`contracts.test.ts`); a api; o admin e a web, se eles validam com o contrato |
| um store ou uma tabela | a infra (com `bun run db:generate` antes, se a tabela mudou); a api |
| uma rota ou um módulo da api | a api; o admin e a web, que chamam a rota |
| uma página, um layout ou uma feature da web ou do admin | o app |
| um `package.json`, um import entre workspaces, um arquivo movido | `bun run test:tooling` (e `bun run lint:generate` se um manifesto mudou) |
| a matriz de permissões | `@tc96/auth-schemas`, `@tc96/auth-config` e a api |

| Para rodar | Comando |
| --- | --- |
| um workspace | `bun run --filter '@tc96/<nome>' test` |
| um arquivo | `bun test <caminho>`, de dentro do workspace |
| testes pelo nome | `bun test -t "<parte do nome>"` |
| a suíte de navegador por tag | `bun run test:e2e -- --grep @smoke` (ou `@auth`, `@tasks`, `@regression`) |
| tudo, como o CI | `bun run check` |

- **Nenhum `test.only` vai para o commit:** ele faz o resto do arquivo passar sem rodar.
- **Um `test.skip` precisa de um comentário com o motivo e a issue que o reabre.** Um teste pulado sem motivo é um comportamento que ninguém protege mais.

## Fora do portão

- **Navegador:** a suíte Playwright de `@tc96/playwright` (`apps/playwright`, `bun run test:e2e`) roda sob demanda, fora do `bun run check`.
- **Tooling:** `bun run test:tooling` roda as regras do `@tc96/boundaries` sobre o repositório real e sobre fixtures que provam cada recusa. Ele faz parte do `bun run check`.

## Regras de escrita

- O teste fica em `test/` do workspace que ele prova. Dois arquivos de `test/` com o mesmo conteúdo são recusados: um helper compartilhado vai para um kit.
- Um teste não depende do `.env` de quem o roda: ele passa uma `source` explícita ao `createEnv`, e os valores fixos ficam no `.env.test`.
- Um teste novo acompanha toda mudança de código, mesmo que ninguém tenha pedido.
