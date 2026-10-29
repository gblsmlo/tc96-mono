# @tc96/users

Usuários: o contrato, as regras de negócio e o acesso a dados. A tabela e os schemas Zod gerados dela são do `@tc96/database`; este pacote os estreita e acrescenta as regras. Não conhece HTTP nem nenhum app.

## Arquivos

```
src/
  contract/
    query.ts      os schemas sem tabela (listUsersQuery, userIdParams), que o browser do admin importa
                  por @tc96/users/contract/query
    user.ts       os schemas sobre a tabela (createUserBody, updateUserBody, userResponse, userPage)
    index.ts      @tc96/users/contract: os dois; cada schema com o tipo inferido ao lado
  repository.ts   listUsers, getUserById, updateUser, deleteUser
  index.ts
test/
  contract.test.ts       os schemas sozinhos
  repository.test.ts     as funções sobre um Postgres em memória (createTestDb do @tc96/database, com as migrations)
  postgres.test.ts       o que só o driver de produção mostra (o erro do Bun SQL), num Postgres real: bun run test:pg
  public-fields.test.ts  a lista de campos públicos, e nenhuma função devolve campo fora do userResponse
  seed.test.ts           o seed do @tc96/database só grava usuários que passam no createUserBody
```

## De onde vem cada coisa

```
users ──► userSelectSchema / userInsertSchema / userUpdateSchema      @tc96/database/schemas (drizzle-zod)
              │ .pick(), .extend(userFieldRules)
              ▼
          userResponse, createUserBody, updateUserBody                contract/user.ts
              │ z.infer, ao lado de cada schema
              ▼
          User, CreateUserBody, ...                                   contract/user.ts
```

- **O `contract/` é a única fonte de schemas e tipos.** Cada schema de porta tem o tipo inferido ao lado (`z.infer`); não há `types.ts` nem tipo escrito à mão. Quem só precisa do tipo usa `import type`, que não leva nada para o bundle do browser.
- **O que o browser importa não conhece a tabela.** `contract/user.ts` é construído sobre `@tc96/database/schemas`, e importá-lo leva a definição da tabela para o bundle. Um schema sem tabela vai em `contract/query.ts`, que o lint proíbe de importar o `@tc96/database`, e o admin só importa esse em runtime.
- **O `userResponse` decide o que sai.** O repository lê só as chaves dele; uma coluna escondida sai com `.omit()`. A lista de campos públicos fica fixada no `public-fields.test.ts`.
- **As regras de campo ficam no contrato** (`userFieldRules`: trim, tamanho, e-mail) e entram por `.extend()` no corpo de criar e no de alterar. O `.extend()` troca o campo inteiro: uma regra numa coluna que aceita nulo precisa repetir `.nullable()`.
- **Regras do objeto inteiro ficam no contrato, depois do `.pick()`**, como o "pelo menos um campo" do update. No Zod 4, `.pick()` não funciona num schema que já passou por `.refine()`.
- **O contrato é o que mais de uma porta usa.** Um schema que só uma porta precisa mora nela. O `userIdParams` mora aqui porque a rota do api e a server function do admin validam o mesmo id.
- **Este pacote não cria usuário.** O Better Auth (`@tc96/auth`) é a única porta de criação, para que todo usuário tenha a conta com que entra; ele aplica o `createUserBody` e o `updateUserBody` nos seus hooks. Os testes gravam a linha direto na tabela, como fixture.
- **Um e-mail novo não está verificado.** O `updateUser` zera `emailVerified` quando o e-mail muda, no mesmo `UPDATE` (o `SET` lê a linha de antes).

## O que cada função devolve

Uma falha esperada volta como valor, nunca como exceção:

| Função | Sucesso | Falhas |
| --- | --- | --- |
| `listUsers(db, { limit, offset })` | `{ items, total, hasMore }` | nenhuma |
| `getUserById(db, id)` | o usuário | `undefined` |
| `updateUser(db, { id, patch })` | o usuário | `'email-taken'` · `undefined` |
| `deleteUser(db, id)` | `true` | `false` |

"O usuário" é sempre o público: as queries leem só as colunas que são chaves do `userResponse`. Hoje ele é a linha inteira; uma coluna que não pode sair entra com `.omit()` nele, e o `public-fields.test.ts` falha até alguém decidir sobre cada coluna nova. Uma função que um dia precise de uma coluna escondida (o hash de senha num login) seleciona essa coluna pelo nome e não a devolve junto com o usuário.

```bash
bun test            # 16 testes (o postgres.test.ts fica skip)
bun run test:pg     # o postgres.test.ts, com docker compose up -d db
bun run typecheck
```
