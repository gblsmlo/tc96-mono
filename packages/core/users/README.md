# @tc96/users

A entidade base: a tabela, os schemas, as regras e o acesso a dados de usuários. Não conhece HTTP nem nenhum app.

## Arquivos

```
src/
  schema.ts       a tabela e os schemas base (select, insert, update), com as regras de coluna
  contract.ts     publicUserFields, createUserBody, updateUserBody, userResponse, listUsersQuery, userPage
  types.ts        User, UserSelect, UserCreate, UserUpdate (só tipos)
  repository.ts   createUser, listUsers, getUserById, updateUser, deleteUser
  index.ts
test/
  contract.test.ts       os schemas sozinhos
  repository.test.ts     as funções sobre um Postgres em memória (PGlite)
  public-fields.test.ts  nenhuma função devolve campo fora de publicUserFields
  db.ts                  o PGlite, com a tabela gerada do schema.ts
```

## De onde vem cada coisa

```
users (tabela) ──► userSelectSchema / userInsertSchema / userUpdateSchema      schema.ts
                       │ .pick()
                       ▼
                   userResponse, createUserBody, updateUserBody                contract.ts
                       │ z.infer
                       ▼
                   User, CreateUserBody, ...                                   types.ts, contract.ts
```

- **As regras de campo ficam na base** (trim, tamanho, e-mail), então valem para criar e para alterar.
- **Regras do objeto inteiro ficam no contrato, depois do `.pick()`**, como o "pelo menos um campo" do update. No Zod 4, `.pick()` não funciona num schema que já passou por `.refine()`.
- **O contrato é o que mais de uma porta usa.** Um schema que só uma porta precisa, como o parâmetro de rota do api, mora nela.

## O que cada função devolve

Uma falha esperada volta como valor, nunca como exceção:

| Função | Sucesso | Falhas |
| --- | --- | --- |
| `createUser(db, input)` | o usuário | `undefined`: e-mail em uso |
| `listUsers(db, { limit, offset })` | `{ items, total, hasMore }` | nenhuma |
| `getUserById(db, id)` | o usuário | `undefined` |
| `updateUser(db, { id, patch })` | o usuário | `'email-taken'` · `undefined` |
| `deleteUser(db, id)` | `true` | `false` |

"O usuário" é sempre o público: as queries leem só as colunas de `publicUserFields`. Uma função que um dia precise de uma coluna escondida (o hash de senha num login) seleciona essa coluna pelo nome e não a devolve junto com o usuário.

```bash
bun test            # 14 testes
bun run typecheck
```
