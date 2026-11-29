# 0011. O domínio declara portas; a infra as implementa

- **Status:** Accepted (dono, 2026-11-28). Decidido pelo dono do repositório, antes de escrever as skills de arquitetura da fábrica.
- **Date:** 2026-11-28
- **Origin:** a funcionalidade TASKS-01, construída com a skill `arch-monorepo` como consumidora real, mostrou que o template era em camadas (o domínio importava a infra) e que a skill assumia o contrário. O dono escolheu inverter o template.
- **Supersedes:** a linha `domain` da tabela da `.specs/TEMPLATE.md`, seção 5 ("pode importar `infra`, `contract`"), a frase "a direção do template fica `app → domain/sdk/client → contract/infra`" da mesma seção, e a regra do `AGENTS.md`, seção "Database", de que o contrato do domínio estreita os schemas gerados pelo drizzle-zod. Refina a ADR-0006 (a matriz de kinds). O resto das ADRs 0006 e 0007 continua valendo.

## Context

Fatos lidos em 2026-11-28, em `feat/tasks-capability` @ `1fef42d`:

- **O domínio importava a infra.** `packages/core/users/src/repository.ts` importava `@tc96/database`, `@tc96/database/schemas` e `drizzle-orm`, e cada função recebia o `db` como primeiro argumento. O `contract.ts` montava os schemas a partir de `userSelectSchema`, `userInsertSchema` e `userUpdateSchema`, gerados pelo drizzle-zod.
- **A matriz provava a direção.** `packages/tooling/boundaries/src/boundaries.ts` permitia `domain: ['infra', 'contract']` e proibia `infra → domain`.
- **Testar uma regra exigia banco.** As regras de owner do AUTHZ-01 (`owner-only`, `last-owner`, `actor-not-member`) só rodavam sobre PGlite, misturadas com o SQL dos locks.
- **O controller abria a transação.** `apps/api/src/modules/users/index.ts` abria `db.transaction` e passava `tx` ao repository, e o módulo de tasks embrulhava cada chamada em `withOrganization`. Cada controller sabia de transação e de RLS.
- **O contrato chegava ao bundle do admin com `drizzle-orm/pg-core`.** O comentário de `src/schemas/index.ts` registrava isso como aceito.
- **O B4 não lia `devDependencies`.** Um ciclo domínio ↔ infra pelas devDependencies passaria em silêncio.

## Decision

O template passa a ser **ports and adapters**. A dependência do código-fonte aponta para o domínio:

```
apps/api (composição)  ──►  @tc96/users, @tc96/tasks      domain: contrato, porta, regras, use-cases; só zod
        │                          ▲ import type, em devDependencies
        └──────────────►  @tc96/database/stores            infra: createUserStore, createTaskStore
```

**Domínio** (`packages/core/<entidade>`):
- `src/contract.ts`: os schemas Zod de cada porta, **escritos à mão**, com o tipo inferido ao lado.
- `src/gateway.ts`: as portas, interfaces que dizem do que o domínio precisa nas palavras dele.
- `src/rules.ts`: as regras puras, sem armazenamento, relógio nem framework.
- `src/use-cases.ts`: o que o domínio faz, no formato `(porta, input)`. Um use-case que escreve abre a transação pela porta (`transaction(work)`).
- Importa só `contract` e bibliotecas isomórficas: nunca `infra`, `drizzle-orm` ou `@tc96/database`.

**Infra** (`@tc96/database`):
- `src/stores/` implementa as portas: o SQL, os locks `for update` e o `withOrganization` de uma tabela de tenant.
- Importa o domínio só com `import type`, declarado em `devDependencies`.
- Um teste da infra pode importar valores do domínio, para compor o store com os use-cases e prová-los sobre PGlite.
- Sai o drizzle-zod; `test/contracts.test.ts` prova que cada contrato à mão ainda bate com a tabela e fixa as colunas que ele deixa de fora.

**App**: só a raiz de composição (`apps/api/src/app.ts`) constrói os stores e os entrega aos módulos. Nenhum módulo importa `@tc96/database`, abre transação ou chama `withOrganization`.

**Boundaries:**
- `MATRIX.domain = ['contract']`.
- `infra → domain` só com `import type` em `devDependencies`, espelho do `sdk → infra`.
- O B4 lê todos os campos de dependência.

## Alternatives

- **Manter o template em camadas** (o domínio recebe o `db`). Perdeu: a regra de negócio só se testava com banco, o controller sabia de transação e de RLS, e o contrato levava `drizzle-orm/pg-core` ao bundle do admin.
- **Portas implementadas no próprio pacote de domínio** (um `store.ts` com drizzle dentro de `core`). Perdeu: o domínio continuaria importando a infra, que é exatamente a dependência que esta ADR inverte.
- **Manter o contrato derivado do drizzle-zod, importado pela infra.** Perdeu: o contrato mora no domínio, e o domínio não importa a infra. Derivá-lo da tabela exigiria a aresta proibida. O teste de drift cobre o que a derivação garantia: uma coluna nova falha até alguém decidir.
- **Um pacote de stores por domínio** (`packages/infra/users-store`). Perdeu por ora: toda tabela já mora em `@tc96/database`, e um pacote por domínio multiplicaria workspaces sem uma responsabilidade nova. O custo aceito é que `@tc96/database` passa a receber arestas de todo domínio.

## Consequences

- **Testes.** Uma regra se testa sem banco (`rules.test.ts`, e `use-cases.test.ts` com uma porta em memória). O SQL se testa na infra, com os use-cases reais. O lock passou a ter prova: um teste captura o SQL e confere `for update` em ordem de `members.id`. Antes não havia nenhuma, porque o PGlite tem uma conexão só.
- **Comportamento.** As rotas da api não mudam: os testes da api passam sem mudança de asserção.
- **Custo.** Cada entidade nova escreve uma porta e um store, e o contrato à mão pode divergir da tabela. O teste de drift pega a divergência de chave, tipo e nulidade, não a de regra.
- **Tasks.** Uma `withOrganization` por chamada impede um use-case de tasks com várias operações atômicas. Quando um aparecer, tasks ganha um `transaction` como o de users.
- **Projetos nascidos do template.** Precisam portar à mão: é a versão 1.0.0 do `CHANGELOG.md`.

## Open questions

- O `managesSomething` de `@tc96/auth-config` ignora `task` por uma lista (`WORK_RESOURCES`). Se surgirem mais recursos de trabalho, a lista pode virar um campo da matriz em `@tc96/auth-schemas/access`. Decide o dono quando o segundo aparecer.
