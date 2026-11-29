# @tc96/activity

A trilha durável do que aconteceu em cada registro de uma organização, para auditoria e acompanhamento. A tabela `activity_events` e os schemas Zod gerados dela são do `@tc96/database`; este pacote os estreita e acrescenta as regras. Não conhece HTTP nem nenhuma app.

## Regras

- **Só se acrescenta.** Nenhuma função altera ou apaga um evento. O evento sobrevive ao registro (sem FK em `entity_id`) e ao autor (`actor_user_id` vira `null`).
- **Na mesma transação da escrita.** Quem grava passa o `tx` para o `recordActivity`: o evento entra ou sai junto com a mudança que descreve.
- **De uma organização.** `activity_events` é tabela de tenant (`tenantTable`): grava e lê dentro de `withOrganization`, e `listActivity` filtra por `organizationId` também.
- **Tipo de entidade em snake_case** (`task`, `invoice_line`), escolhido pelo domínio dono do registro; o banco confere o mesmo formato.
- **Ação `<entidade>.<verbo>`**, por exemplo `task.created`. O domínio dono do registro escolhe o vocabulário; a app traduz.
- **Autor nulo é o sistema** (`actorType: 'system'`).
- **`changes` guarda valores só de catálogo fechado.** Cada domínio declara o seu catálogo para o `diffFields`: `value` guarda `from`/`to` (status, prioridade); `name` guarda só o campo (texto livre, datas, dado pessoal).
- **Sem checagem de acesso.** O `listActivity` lê a trilha de um registro que quem chama já leu com a regra de acesso dele.
- **Mais novo primeiro**, por `occurred_at` e `id`; o cursor é o `id` do último evento da página.

## O que cada função devolve

| Função | Sucesso | Falhas |
| --- | --- | --- |
| `recordActivity(db, input)`, `recordActivities(db, inputs)` | nada | lança se um input fura o contrato ou se a organização não é a do escopo |
| `listActivity(db, { organizationId, entityType, entityId, cursor, limit, actionPrefix })` | `{ items, nextCursor }` | nenhuma |
| `diffFields(before, after, catalog)` | a lista de mudanças | nenhuma |
