# Env

Este documento é a fonte das regras de variáveis de ambiente: onde fica cada `.env`, como ele nasce, a precedência do Bun e como o código lê. O [`AGENTS.md`](../../AGENTS.md) só aponta para cá.

## Sumário

1. [Onde fica cada arquivo](#1-onde-fica-cada-arquivo)
2. [Como os arquivos nascem](#2-como-os-arquivos-nascem)
3. [Precedência](#3-precedência)
4. [O que entra no git](#4-o-que-entra-no-git)
5. [Testes](#5-testes)
6. [Processos no Node](#6-processos-no-node)
7. [Como o código lê](#7-como-o-código-lê)

---

## 1. Onde fica cada arquivo

Um `.env` por app que sobe (`apps/<app>/.env`), mais `packages/infra/database/.env` para o drizzle-kit e o seed. Nunca um na raiz.

O Bun lê os `.env` a partir do diretório de trabalho, e `bun run --filter` define esse diretório como o do workspace, então um `.env` na raiz nunca é carregado. Não se usa `--env-file=../../.env`.

## 2. Como os arquivos nascem

`bun run env:copy` copia cada `.env.example` da árvore para o `.env` ao lado: `apps/api`, `apps/admin`, `apps/web`, `apps/playwright` e `packages/infra/database`, e qualquer exemplo que apareça depois, fora de `node_modules`, `.git`, saída de build e `.claude`. Não sobrescreve um `.env` que já existe. Cada arquivo novo fica legível só pelo dono. No `.env` novo da api, um `BETTER_AUTH_SECRET` que o exemplo deixa de fora, deixa vazio ou preenche com um placeholder público (`dev-only-secret-change-me…`, `compose-only-secret-change-me…`) é trocado por um segredo aleatório, que o comando não imprime.

`bun run template:init <scope>` prepara só os quatro da api, do admin, da web e do banco, com as mesmas regras, e segue com o install e o banco.

A api precisa do Postgres (`docker compose up -d --wait db`). O serviço `api` do compose lê `BETTER_AUTH_SECRET` de `apps/api/.env` (`env_file`), então o compose precisa desse arquivo e nenhum segredo é commitado.

## 3. Precedência

A precedência do Bun, o último vence: `.env`, depois `.env.{NODE_ENV}`, depois `.env.local`, depois o shell. Sem `NODE_ENV`, o Bun escolhe `.env.development`. `NODE_ENV` só seleciona um arquivo quando vem do shell.

## 4. O que entra no git

Commitados: `.env.example` (o modelo) e `.env.test` (valores de teste). Ignorados: `.env`, `.env.local`, `.env.*.local`. Não há `.env.production`: produção recebe a config da plataforma, que vence qualquer arquivo. As imagens excluem todos os arquivos `.env*`.

## 5. Testes

`bun test` define `NODE_ENV=test` e carrega `.env`, depois `.env.test`, depois `.env.test.local`. Um teste não depende do `.env` de quem o roda: passa uma `source` explícita ao `createEnv`, e os valores fixos ficam no `.env.test`.

## 6. Processos no Node

`bun run` não repassa o `.env` a processos filhos que rodam no Node: o admin recebe o `.env` do Nitro, e o `drizzle-kit` não recebe nada. Use `bun --bun drizzle-kit …` quando ele precisar de `DATABASE_URL`.

Um comando chamado pelo nome do pacote (`bun --bun <bin>`, como o `playwright`) recebe o `.env` do workspace por `--env-file=.env`, explícito: o Bun 1.4.6 deixou de carregá-lo sozinho nesse caso, e o comando não pode depender da versão do Bun. Sem o arquivo (o CI), o Bun segue sem erro, e o shell continua vencendo o arquivo.

## 7. Como o código lê

As variáveis se leem por `createEnv` de `@tc96/env`, validadas uma vez na fronteira do app (por exemplo `apps/api/src/env.ts`), não com `process.env` cru no código. A web é a exceção: como cliente, ela não importa infra e valida com `zod` direto em `apps/web/src/env.ts`.
