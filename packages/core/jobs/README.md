# @tc96/jobs

Fila de tarefas em segundo plano no Postgres. A tabela `jobs` é do `@tc96/database`, que também tem o store que implementa a porta deste pacote (`createJobStore`); o contrato é escrito aqui à mão. Não conhece HTTP, nenhuma app nem o que cada tarefa faz: quem a roda é o worker da app.

## Regras

- **De uma organização.** `jobs` é tabela de tenant (`tenantTable`). `enqueue`, `readJob`, `renew`, `complete`, `fail` e `release` recebem um `db` já dentro de `withOrganization` e filtram por `organizationId` também.
- **`claim` e `purgeDone` não pedem organização.** Visitam cada organização em ordem de id, cada uma no seu `withOrganization`; os ids vêm do `createOrganizationStore` do auth, que a raiz de composição passa ao `createJobStore(db, organizations)`; `claim` para no primeiro job que acha. Sem função `SECURITY DEFINER` e sem papel com `BYPASSRLS`: a tabela tem só a política de tenant.
- **Um claimer por job.** `claim` trava a linha com `FOR UPDATE SKIP LOCKED` e devolve o job `running`, com `attempts + 1` e um lease. Um job `running` com o lease vencido volta a ser pego.
- **Retry.** `fail` espera 1 e depois 5 minutos (`RETRY_DELAYS_MS`); a terceira falha deixa o job `dead`. `release` devolve um job à fila sem gastar tentativa.
- **Deduplicação por organização.** Um `dedupeKey` vivo (`queued`, `running`, `failed`) na mesma organização não cria outro job: `enqueue` devolve o existente com `created: false`.
- **Retenção.** `purgeDone` apaga os `done` com mais de 30 dias (`DONE_RETENTION_DAYS`); os `dead` ficam.
- **Tipo em kebab-case** (`send-digest`), conferido pelo contrato.

## Limite conhecido

`claim` sempre começa pela organização de menor id: uma organização com fila cheia passa na frente das outras, e cada chamada abre uma transação por organização até achar um job. Com muitas organizações, troque por uma função `SECURITY DEFINER` com uma política para o dono da tabela, e acrescente a exceção ao verificador de isolamento.
