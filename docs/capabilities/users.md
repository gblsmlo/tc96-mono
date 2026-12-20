# users

Status: verified · Applies to: monorepo, feature-based

Os membros de uma organização: listar, ler, renomear e remover, com a regra de quem pode mudar um dono.

## Data it owns

- O `name` da linha de `users` (`packages/infra/database/src/schemas/users.ts`). A mesma linha é escrita também pela família de auth (Better Auth: e-mail, verificação, imagem); o e-mail só a própria pessoa troca.
- Não grava `members`, que é do auth (Better Auth): a filiação criada com o usuário, o lock da regra do dono e a remoção passam pela porta `UsersTransaction`, que o `app.ts` preenche com o `createMembershipStore` de `packages/infra/database/src/stores/auth.ts`, na mesma transação.

## Rules and refusals

- `actor-not-member`: quem pede não é mais membro → 403.
- `owner-only`: só um dono muda ou remove um dono → 403.
- `last-owner`: o último dono não sai → 409.
- `not-member`: o alvo não é membro → 404.
- Remover a si mesmo → 409; e-mail já usado no cadastro → 409.

As recusas vêm de `packages/core/users/src/rules.ts`; o mapa para HTTP está em `apps/api/src/features/users/users.refusals.ts`.

## Vertical

| Layer | Unit |
|---|---|
| Domain | `packages/core/users` |
| Store | `packages/infra/database/src/stores/users.ts` |
| Server app | `apps/api/src/features/users` (`GET /me` incluído) |
| Client app | `apps/admin/src/features/users` |

## Doors

| Export | Holds | Imported by |
|---|---|---|
| `.` | casos de uso (`createUser`, `getUserById`, `getSessionUser`, `updateUser`, `removeMember`) e `createUsersUseCases`, que o `app.ts` monta, as regras e as portas `UsersGateway`, `UsersTransaction` | `apps/api`, `packages/infra/database` |
| `./contract` | os schemas Zod e os tipos (`createUserBody`, `updateUserBody`, `listUsersQuery`, `userResponse`, `userPage`) e as recusas de cada comando (`createUserRefusal`, `updateUserRefusal`, `removeMemberRefusal`) | `apps/api`, `apps/admin` |

## Reaches

O pacote importa só `zod`; o alcance é no store.

| Capability | Through | What |
|---|---|---|
| auth | a porta `UsersTransaction` (`insertMembership`, `lockMemberships`, `deleteMembership`), preenchida no `app.ts` com o `createMembershipStore` do auth | grava e trava `members` pelo store do dono (`ARCH-06`) |
| auth | `packages/infra/database/src/stores/users.ts` (`isMemberOf`) | lê `members` direto para filtrar as consultas por organização; o `mono-review` aponta como `ARCH-07` |

## Features

| Feature (who can do what, done when) | Spec | Status | PR |
|---|---|---|---|
| Um operador lista os membros e salva o nome de um deles | [test-cases/users/admin-users.md](../../test-cases/users/admin-users.md) | shipped | — |

## Tests

The level of each unit: [../TESTING.md](../TESTING.md), "By unit".
