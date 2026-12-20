# @tc96/activity

A trilha durável do que aconteceu em cada registro de uma organização, para auditoria e acompanhamento. A tabela `activity_events` é do `@tc96/database`, que também tem o store que implementa a porta deste pacote (`createActivityStore`); o contrato é escrito aqui à mão. Não conhece HTTP nem nenhuma app.

## Regras

- **Só se acrescenta.** Nenhuma função altera ou apaga um evento. O evento sobrevive ao registro (sem FK em `entity_id`) e ao autor (`actor_user_id` vira `null`).
- **Na mesma transação da escrita.** Quem grava monta o store sobre o `tx` (`createActivityStore(tx)`) e o passa ao `recordActivity`: o evento entra ou sai junto com a mudança que descreve.
- **De uma organização.** `activity_events` é tabela de tenant (`tenantTable`): grava e lê dentro de `withOrganization`, e `listActivity` filtra por `organizationId` também.
- **Tipo de entidade em snake_case** (`task`, `invoice_line`), escolhido pelo domínio dono do registro; o banco confere o mesmo formato.
- **Ação `<entidade>.<verbo>`**, por exemplo `task.created`. O domínio dono do registro escolhe o vocabulário; a app traduz.
- **Autor nulo é o sistema** (`actorType: 'system'`).
- **`changes` guarda valores só de catálogo fechado.** Cada domínio declara o seu catálogo para o `diffFields`: `value` guarda `from`/`to` (status, prioridade); `name` guarda só o campo (texto livre, datas, dado pessoal).
- **O nome do autor vem de users.** O store guarda só o `actor_user_id`; o `listActivity` pede os nomes pela porta `ActorNames`, que a raiz de composição preenche com o `getUserNames` de `@tc96/users`. Um usuário apagado aparece como autor nulo.
- **Sem checagem de acesso.** O `listActivity` lê a trilha de um registro que quem chama já leu com a regra de acesso dele.
- **Mais novo primeiro**, por `occurred_at` e `id`; o cursor é o `id` do último evento da página.

## O que cada função devolve

| Função | Sucesso | Falhas |
| --- | --- | --- |
| `recordActivity(store, input)`, `recordActivities(store, inputs)` | nada | lança se um input fura o contrato ou se a organização não é a do escopo |
| `listActivity(store, actors, { organizationId, entityType, entityId, cursor, limit, actionPrefix })` | `{ items, nextCursor }` | nenhuma |
| `diffFields(before, after, catalog)` | a lista de mudanças | nenhuma |
