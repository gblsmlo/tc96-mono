# @tc96/database

O que todo banco do monorepo faz igual, sem conhecer nenhuma tabela: o client de produção, a aplicação das migrations e o banco de teste em memória. Cada app que tiver banco usa estas funções em vez de escrever a própria cópia.

## O que tem

| Import | Export | O que é |
| --- | --- | --- |
| `@tc96/database` | `Database` | sem argumento, o tipo aberto que as funções dos pacotes de `core` recebem; com `<typeof schema>`, o client tipado de um app |
| | `connectPostgres(url, schema)` | o client de produção: Bun SQL, colunas em snake_case |
| | `migratePostgres(url, folder)` | aplica as migrations pendentes e fecha a conexão |
| `@tc96/database/testing` | `createTestDb(schema, { migrationsFolder? })` | um Postgres em memória (PGlite): com a pasta, roda as migrations do app; sem ela, gera o DDL a partir do schema |

## O que não tem, de propósito

- **Nenhuma tabela.** A tabela é do domínio e mora em `packages/core/<capacidade>/src/schema.ts`. Este pacote não importa `core` nem `apps`.
- **Nenhuma migration.** Cada banco pertence ao app que faz o deploy dele, e as migrations ficam em `apps/<app>/drizzle/`.

## Como um app usa

```ts
// apps/<app>/src/db/client.ts: quais tabelas este banco tem
const schema = { users }
export type Database = TypedDatabase<typeof schema>
export const createDb = (url: string) => connectPostgres(url, schema)

// apps/<app>/src/db/migrate.ts
await migratePostgres(env.DATABASE_URL, `${import.meta.dir}/../../drizzle`)   // MONO-08

// apps/<app>/test/db.ts
export const createTestDb = () => createPostgres({ users }, { migrationsFolder: `${import.meta.dir}/../drizzle` })
```

O `@electric-sql/pglite` e o `drizzle-kit` são peers opcionais: estão onde os testes rodam e não entram numa instalação `--production`.

## Verificando

```bash
bun test            # 1 teste: o banco gerado a partir do schema, em snake_case
bun run typecheck
```
