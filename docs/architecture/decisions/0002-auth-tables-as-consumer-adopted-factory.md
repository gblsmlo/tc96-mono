# 0002. As tabelas de auth são uma fábrica que o pacote de banco do consumidor adota; as migrations continuam do consumidor

- **Status:** Superseded by ADR-0007 (dono, na conversa de 2026-11-14)
- **Date:** 2026-11-07
- **Origin:** `.specs/features/CORE-01-auth/spec.md`
- **Supersedes:** none

## Context

No tc96-mono o `@tc96/database` é o modelo de persistência; `@tc96/database/schemas` só pode importar `drizzle-orm`, `drizzle-zod` e `zod` (`tc96-mono/AGENTS.md:13`), o drizzle-kit é dono das migrations, e as tabelas do Better Auth vivem em `schemas/auth.ts` como qualquer outra, nunca por `npx auth generate` ou `auth migrate` (`tc96-mono/AGENTS.md:17`). O adapter do Better Auth confere as tabelas na primeira query. O lemind estende `members` e `organizations` com colunas próprias (`lemind-mono/packages/infra/database/src/schemas/auth.ts:37,51-55`). A tenancy (RLS) do tc96-mono mantém uma allowlist por tabela (`tc96-mono/packages/infra/database/test/tenancy.test.ts:14-21`), e o deploy aplica migrations antes da api, uma vez.

## Decision

Vamos expor as tabelas de auth como uma fábrica, `authSchema({ users })`, na entrada `@tc96/core-auth/schema`. A fábrica devolve as seis tabelas padrão (`sessions`, `accounts`, `verifications`, `organizations`, `members`, `invitations`) com as mesmas colunas, FKs, índices e nomes do tc96-mono, montadas a partir de construtores de colunas exportados pelo mesmo módulo (`userColumns`, `sessionColumns`, `accountColumns`, `verificationColumns`, `organizationColumns`, `memberColumns`, `invitationColumns`, `timestamps`). O pacote de banco do consumidor espalha essas tabelas no seu schema (`export const { sessions, ... } = authSchema({ users })`) e gera e aplica as migrations com o seu drizzle-kit. Um consumidor com colunas extras monta a tabela com os construtores. `createAuth(db, { schema })` recebe esse schema. O pacote não publica migration nem abre conexão, e a entrada `/schema` não importa `better-auth`.

**Axis that decided it:** state ownership

## Alternatives

| Alternative | Why it was discarded |
| --- | --- |
| (a) o pacote traz as próprias migrations (`auth migrate`) | quem faz deploy é dono do banco, do RLS e da ordem das migrations |
| (b) o pacote é dono de um `database` inteiro que o consumidor importa | o consumidor tem suas tabelas de domínio no mesmo schema e um só drizzle-kit |
| (c) o pacote recebe só nomes de tabela e o consumidor escreve as colunas à mão (status quo) | é a cópia que diverge |

## Consequences

- **Gains:** o consumidor mantém a regra "migrations só para frente, expand/contract" e a allowlist de tenancy; a adoção no tc96-mono não gera migration (prova: drift test); extensão por composição (lemind).
- **Costs:** a fábrica tem de reproduzir os nomes exatos de índice e FK ou o consumidor ganha uma migration indevida; toda mudança de coluna no core vira uma migration no consumidor no upgrade (o CHANGELOG precisa dizer "rode `db:generate`"); o tipo do `schema` em `createAuth` precisa aceitar tabelas estendidas (proposto: `AuthSchema & Record<string, unknown>`); o pacote precisa da sua própria fixture de `users` e de migrations de teste.
- **Verifiable invariants:**
  1. `generateMigration(snapshot, authSchema-based schema)` é `[]` no tc96-mono depois da adoção (integração: `packages/infra/database/test/drift.test.ts` do consumidor, também no consumer check).
  2. `src/schema/**` e `dist/schema/index.js` importam só `drizzle-orm`/`drizzle-orm/pg-core` (estático: `test/schema-entry.test.ts`).
  3. O Better Auth grava e lê em PGlite construído das migrations da fixture (integração: `test/auth.test.ts`).
  4. A fixture do pacote não tem drift (unit: `test/drift.test.ts`).
