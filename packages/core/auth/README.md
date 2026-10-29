# @tc96/auth

Autenticação com [Better Auth](https://better-auth.com), sobre as tabelas do `@tc96/database`. Não conhece HTTP nem nenhum app: a api monta o handler.

## Arquivos

```
src/
  auth.ts         createAuth(db, { secret, baseURL }), os tipos Auth e AuthSession
  index.ts
test/
  auth.test.ts    cadastro, login e sessão sobre um Postgres em memória (createTestDb, com as migrations)
  seed.test.ts    todo usuário do seed do @tc96/database entra com o e-mail e SEED_PASSWORD
```

## Decisões

- **Uma identidade só.** O usuário do Better Auth é a linha de `users`: `usePlural` aponta os modelos para `users`, `sessions`, `accounts` e `verifications`, e `generateId: 'serial'` deixa o Postgres gerar os ids inteiros. Senha (hash) e tokens ficam em `accounts` e `sessions`, nunca em `users`.
- **A única porta de criação.** Todo usuário nasce aqui (o `sign-up` grava `users` e `accounts`), então ninguém fica sem a conta com que entra; o `@tc96/users` não cria usuário e o api não tem `POST /users`.
- **As regras de campo são as do contrato.** Os endpoints do Better Auth mal conferem `name` (`z.string()` no `sign-up`, nada no `update-user`). Os `databaseHooks.user` passam todo create e todo update que traga `name` ou `email` pelo `createUserBody`/`updateUserBody` do `@tc96/users/contract`, e respondem 400 (`INVALID_USER_FIELDS`) quando o contrato recusa. As escritas do próprio Better Auth sem esses campos (`emailVerified`, `updatedAt`) passam direto.
- **O `image` ainda não tem regra.** O `update-user` grava qualquer valor nele, e o contrato não diz o que é uma imagem válida: fica para uma próxima entrega.
- **Está em `core`, mas é integração, não domínio.** Ele precisa das tabelas, e só `@tc96/database` conhece tabela em `infra`, por isso mora aqui. O custo: o Better Auth decide colunas de `users` (`emailVerified`, `image`), e um plugin dele que acrescente coluna ao usuário (`role`, `banned`, ...) entra na tabela de domínio. O `public-fields.test.ts` do `@tc96/users` falha nesse dia, e alguém decide se a coluna sai nas respostas.
- **O id sai como string.** O Better Auth devolve todo id como texto (`session.user.id === '1'`); quem chama uma função de `core` converte com `Number()`.
- **As tabelas são do `@tc96/database`**, e as migrations do drizzle-kit, como as outras. Não use `npx auth generate` nem `auth migrate`: mude `src/schemas/auth.ts` e rode `bun run db:generate`. O adapter confere as tabelas contra o que o Better Auth grava na primeira query, então uma divergência quebra o `auth.test.ts`.
- **O `db` é o primeiro argumento**, como nos outros pacotes de `core`. Quem chama `createAuth` é a raiz de composição do app, com o segredo do próprio env.
- Hoje só e-mail e senha (`emailAndPassword`). Provedores sociais e plugins entram em `auth.ts`; um plugin com tabela própria pede a tabela em `src/schemas/auth.ts`.

```bash
bun test            # 6 testes
bun run typecheck
```
