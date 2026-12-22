# @tc96/users

Usuários: o contrato, as portas, as regras de negócio e os casos de uso. Não conhece tabela, SQL, HTTP nem nenhum app. Importa só `zod`. O `@tc96/database/stores` implementa as portas (`createUserStore`), e só a raiz de composição do api entrega um store aos casos de uso.

## Arquivos

```
src/
  contract.ts     os schemas de cada porta (createUserBody, updateUserBody, userResponse, listUsersQuery, userPage),
                  escritos à mão, e o tipo inferido de cada um (User, CreateUserBody, UpdateUserBody, ListUsersQuery, UserPage)
                  e as recusas de cada comando (createUserRefusal, updateUserRefusal, removeMemberRefusal)
  gateway.ts      as portas: UsersGateway (transaction, listMembers, findMember, findSessionUser, findNames) e UsersTransaction
                  (insertUser, insertMembership, lockMemberships, renameMember, deleteMembership); as três de filiação
                  são do auth, e o app.ts as preenche com o store dele
  rules.ts        as regras puras: holdsRole, updateRefusal, removalRefusal, pageOf
  use-cases.ts    createUser, listUsers, getUserById, getSessionUser, getUserNames, updateUser, removeMember, no formato
                  (porta, input),
                  e createUsersUseCases(porta), que os entrega já ligados à porta para o app.ts
  index.ts
test/
  contract.test.ts       os schemas sozinhos
  public-fields.test.ts  a lista de campos públicos
  rules.test.ts          as regras sozinhas: dados entram, decisão sai
  use-cases.test.ts      os casos de uso sobre uma porta em memória: o que chega à porta, em que ordem, em que transação
  memory-gateway.ts      a porta em memória, que grava cada chamada
```

O SQL (o e-mail único, o escopo da organização, o `for update` em ordem de `members.id`) é provado pelo store, sobre PGlite e com estes mesmos casos de uso, em `packages/infra/database/test/stores/users.test.ts`. O contrato contra a tabela, em `packages/infra/database/test/contracts.test.ts`.

## O contrato

- **O `contract.ts` é a única fonte de schemas e tipos.** Cada schema de porta tem o tipo inferido ao lado (`z.infer`); não há `types.ts` nem tipo escrito à mão. Quem só precisa do tipo usa `import type`, que não leva nada para o bundle do browser.
- **O `userResponse` decide o que sai.** O store seleciona exatamente as chaves dele (`satisfies Record<keyof User, PgColumn>`), e o `public-fields.test.ts` fixa a lista. Uma coluna nova da tabela fica privada até alguém a pôr aqui; o teste de drift da infra falha até alguém decidir. O `email` da resposta é `z.string()`, sem formato: um formato mais estrito recusaria linhas gravadas antes dele.
- **As regras de campo ficam no contrato** (`userFieldRules`: trim, tamanho, e-mail). O corpo de alterar só tem o nome: o e-mail fica fora (lacuna L3b da AUTHZ-01), e o `.strict()` recusa um `email`.
- **O contrato é o que mais de uma porta usa.** Um schema que só uma porta precisa, como o parâmetro de rota do api, mora nela.

## O escopo da organização (AUTHZ-01)

`users` é identidade entre tenants: uma linha por pessoa, que pode ser membro de várias organizações. Todo caso de uso que o operador de uma organização alcança recebe o `organizationId` da sessão (o `resolve` da macro `permission` do `@tc96/auth-api`), e a porta só responde sobre quem é membro dela. Um usuário de outra organização volta `undefined`, igual a um que não existe, então o api responde 404 e a existência não vaza.

- **Quem abre a transação é o caso de uso, pela porta.** `createUser` grava o usuário e a participação. `updateUser` trava as participações do alvo e de quem pede. `removeMember` trava todas as participações da organização. Os três fazem isso dentro de `users.transaction(...)`. A regra lê o que foi travado, então a regra e a escrita veem os mesmos papéis. O app não abre transação.
- **O pacote não conhece o vocabulário de papéis.** O papel do novo membro e o papel de dono chegam como argumento: o api passa `DEFAULT_ROLE` e `CREATOR_ROLE` do `@tc96/auth-schemas/access` (o domínio `users` não importa outra família).
- **Remover é tirar da organização.** `removeMember` apaga só a participação; o usuário, as contas, as sessões e as outras participações ficam. Ninguém remove a si mesmo por aqui (`'self'`): sair da organização é o `organization/leave` do Better Auth.
- **Só um dono mexe num dono.** `updateRefusal` e `removalRefusal` devolvem `'owner-only'` quando o alvo tem `ownerRole` e quem pede (`actorId`) não tem, a regra do `remove-member` do próprio Better Auth.
- **Alterar é só renomear, e o nome muda em todo lugar.** `updateUser` só alcança um membro, mas a linha é compartilhada: um nome novo aparece em todas as organizações do usuário. Só o nome chega à porta, pelo nome do campo, nunca o `patch`: um `email` posto em runtime nunca a alcança.

## O que cada caso de uso devolve

Uma falha esperada volta como valor, nunca como exceção:

| Caso de uso | Sucesso | Falhas |
| --- | --- | --- |
| `createUser(users, { user, organizationId, role })` | o usuário, já membro | `'email-taken'`: e-mail em uso, em qualquer organização |
| `listUsers(users, { organizationId, limit, offset })` | `{ items, total, hasMore }` dos membros | nenhuma |
| `getUserById(users, { id, organizationId })` | o membro | `undefined`: não existe ou não é membro |
| `getSessionUser(users, id)` | o próprio usuário da sessão, sem escopo (`GET /me`) | `undefined` |
| `getUserNames(users, ids)` | `{ id, name }` de cada id que existe, sem escopo: o autor do activity | nenhuma; um id desconhecido fica de fora |
| `updateUser(users, { id, organizationId, actorId, ownerRole, patch })` (`patch`: só `name`) | o membro | `'actor-not-member'` · `'owner-only'` · `undefined` |
| `removeMember(users, { userId, organizationId, actorId, ownerRole })` | `'removed'` | `'self'` (sair é o `organization/leave` do Better Auth) · `'not-member'` · `'actor-not-member'` · `'owner-only'` |

```bash
bun test            # sem banco
bun run typecheck
```
