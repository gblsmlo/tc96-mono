# @tc96/users

Usuários: o contrato, as regras de negócio e o acesso a dados. A tabela e os schemas Zod gerados dela são do `@tc96/database`; este pacote os estreita e acrescenta as regras. Não conhece HTTP nem nenhum app.

## Arquivos

```
src/
  contract.ts     os schemas de cada porta (createUserBody, updateUserBody, userResponse, listUsersQuery, userPage)
                  e o tipo inferido de cada um (User, CreateUserBody, UpdateUserBody, ListUsersQuery, UserPage)
  repository.ts   createUser, listUsers, getUserById, getSessionUser, updateUser, removeMember
  index.ts
test/
  contract.test.ts       os schemas sozinhos
  repository.test.ts     as funções sobre um Postgres em memória (createTestDb do @tc96/database, com as migrations),
                         o escopo da organização incluído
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
- **As regras de campo ficam no contrato** (`userFieldRules`: trim, tamanho, e-mail) e entram por `.extend()` no corpo de criar e no de alterar. O de alterar só tem o nome: o e-mail fica fora (lacuna L3b da AUTHZ-01), e o `.strict()` recusa um `email`. O `.extend()` troca o campo inteiro: uma regra numa coluna que aceita nulo precisa repetir `.nullable()`.
- **Regras do objeto inteiro ficam no contrato, depois do `.pick()`**, como o "pelo menos um campo" do update. No Zod 4, `.pick()` não funciona num schema que já passou por `.refine()`.
- **O contrato é o que mais de uma porta usa.** Um schema que só uma porta precisa, como o parâmetro de rota do api, mora nela.

## O escopo da organização (AUTHZ-01)

`users` é identidade entre tenants: uma linha por pessoa, que pode ser membro de várias organizações. Toda função que o operador de uma organização alcança recebe o `organizationId` da sessão (o `resolve` da macro `permission` do `@tc96/auth-api`) e só enxerga quem é membro dela, por um `exists` correlacionado em `members` (a tabela vem do `@tc96/database/schemas`; um domínio pode importar infra). Um usuário de outra organização volta `undefined`, igual a um que não existe, então o api responde 404 e a existência não vaza.

- **Quem abre a transação é o app.** `createUser` (o usuário e a linha de `members`), `removeMember` (trava as linhas de `members` da organização com `for update` antes de contar os donos) e `updateUser` (trava as participações do alvo e de quem pede antes da regra do dono) escrevem ou leem e escrevem mais de uma vez: recebem a transação como `db`. O pacote nunca abre uma.
- **O pacote não conhece o vocabulário de papéis.** O papel do novo membro e o papel de dono chegam como argumento: o api passa `DEFAULT_ROLE` e `CREATOR_ROLE` do `@tc96/auth-schemas/access` (o domínio `users` não importa outra família).
- **Remover é tirar da organização.** `removeMember` apaga só a linha de `members`; o usuário, as contas, as sessões e as outras participações ficam. Ele trava as linhas de `members` da organização em ordem de `id` antes de contar os donos.
- **Só um dono mexe num dono.** `removeMember` e `updateUser` devolvem `'owner-only'` quando o alvo tem `ownerRole` e quem pede (`actorId`) não tem, a regra do `remove-member` do próprio Better Auth.
- **Alterar é só renomear, e o nome muda em todo lugar.** `updateUser` só alcança um membro, mas a linha é compartilhada: um nome novo aparece em todas as organizações do usuário. O e-mail não muda por aqui (lacuna L3b da AUTHZ-01, a opção do dono: o e-mail sai do PATCH): um operador que trocasse o e-mail de quem é dono de outra organização, somado à redefinição de senha, tomaria a conta. Só a própria pessoa o troca, pelo `changeEmail` do Better Auth, com verificação.

## O que cada função devolve

Uma falha esperada volta como valor, nunca como exceção:

| Função | Sucesso | Falhas |
| --- | --- | --- |
| `createUser(tx, { user, organizationId, role })` | o usuário, já membro | `undefined`: e-mail em uso, em qualquer organização |
| `listUsers(db, { organizationId, limit, offset })` | `{ items, total, hasMore }` dos membros | nenhuma |
| `getUserById(db, { id, organizationId })` | o membro | `undefined`: não existe ou não é membro |
| `getSessionUser(db, id)` | o próprio usuário da sessão, sem escopo (`GET /me`) | `undefined` |
| `updateUser(tx, { id, organizationId, actorId, ownerRole, patch })` (`patch`: só `name`) | o membro | `'actor-not-member'` · `'owner-only'` · `undefined` |
| `removeMember(tx, { userId, organizationId, actorId, ownerRole })` | `'removed'` | `'not-member'` · `'actor-not-member'` · `'owner-only'` · `'last-owner'` (para quem chama direto) |

"O usuário" é sempre o público: as queries leem só as colunas que são chaves do `userResponse`. Hoje ele é a linha inteira; uma coluna que não pode sair entra com `.omit()` nele, e o `public-fields.test.ts` falha até alguém decidir sobre cada coluna nova. Uma função que um dia precise de uma coluna escondida (o hash de senha num login) seleciona essa coluna pelo nome e não a devolve junto com o usuário.

```bash
bun test            # 26 testes
bun run typecheck
```
