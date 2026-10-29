# @tc96/users

Usuários: o contrato, as regras de negócio e o acesso a dados. A tabela e os schemas Zod gerados dela são do `@tc96/database`; este pacote os estreita e acrescenta as regras. Não conhece HTTP nem nenhum app.

## Arquivos

```
src/
  contract.ts     os schemas de cada porta (createUserBody, updateUserBody, userResponse, listUsersQuery, userPage)
                  e o tipo inferido de cada um (User, CreateUserBody, UpdateUserBody, ListUsersQuery, UserPage)
  repository.ts   createUser, listUsers, getUserById, updateUser, deleteUser
  index.ts
test/
  contract.test.ts       os schemas sozinhos
  repository.test.ts     as funções sobre um Postgres em memória (createTestDb do @tc96/database, com as migrations)
  public-fields.test.ts  a lista de campos públicos, e nenhuma função devolve campo fora do userResponse
  seed.test.ts           o seed do @tc96/database só grava usuários que passam no createUserBody
```

## De onde vem cada coisa

```
users ──► userSelectSchema / userInsertSchema / userUpdateSchema      @tc96/database/schemas (drizzle-zod)
              │ .pick(), .extend(userFieldRules)
              ▼
          userResponse, createUserBody, updateUserBody                contract.ts
              │ z.infer, ao lado de cada schema
              ▼
          User, CreateUserBody, ...                                   contract.ts
```

- **O `contract.ts` é a única fonte de schemas e tipos.** Cada schema de porta tem o tipo inferido ao lado (`z.infer`); não há `types.ts` nem tipo escrito à mão. Quem só precisa do tipo usa `import type`, que não leva nada para o bundle do browser.
- **O `userResponse` decide o que sai.** O repository lê só as chaves dele; uma coluna escondida sai com `.omit()`. A lista de campos públicos fica fixada no `public-fields.test.ts`.
- **As regras de campo ficam no contrato** (`userFieldRules`: trim, tamanho, e-mail) e entram por `.extend()` no corpo de criar e no de alterar. O `.extend()` troca o campo inteiro: uma regra numa coluna que aceita nulo precisa repetir `.nullable()`.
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

"O usuário" é sempre o público: as queries leem só as colunas que são chaves do `userResponse`. Hoje ele é a linha inteira; uma coluna que não pode sair entra com `.omit()` nele, e o `public-fields.test.ts` falha até alguém decidir sobre cada coluna nova. Uma função que um dia precise de uma coluna escondida (o hash de senha num login) seleciona essa coluna pelo nome e não a devolve junto com o usuário.

```bash
bun test            # 16 testes
bun run typecheck
```
