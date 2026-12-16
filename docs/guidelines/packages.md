# Pacotes e dependências

Este documento é a fonte das regras de pacotes e dependências: como nasce um workspace, o que a lista de exports fixa, o catalog e os peers. O [`AGENTS.md`](../../AGENTS.md) só aponta para cá.

## Sumário

1. [Um pacote novo](#1-um-pacote-novo)
2. [Entradas e barrels](#2-entradas-e-barrels)
3. [Dependências de terceiros](#3-dependências-de-terceiros)
4. [O catalog](#4-o-catalog)
5. [Peers](#5-peers)
6. [Comandos](#6-comandos)
7. [Build compartilhado e `@tc96/config`](#7-build-compartilhado-e-tc96config)

---

## 1. Um pacote novo

Criar o workspace na sua pasta, escrever o manifesto `tc96`, declarar o que ele importa, rodar `bun install`, acrescentar o nome às listas do `.oxlintrc.json`, e adicionar `test/entries.test.ts` se for um `contract`, `sdk` ou `client`.

Comportamento novo numa família é planejado localmente em `.specs/` e chega com os cenários em `test-cases/`.

## 2. Entradas e barrels

A lista de exports públicos de uma entrada é fixada no `test/entries.test.ts` do pacote (uma chamada de `checkEntries` do `@tc96/package-checks`): muda-se o código, essa lista e o README do pacote juntos.

Um barrel reexporta com `export * from './<file>'`, nunca com `export { x } from './<file>'`: o Bun pode descartar do bundle o módulo atrás de um reexport nomeado, e o `checkEntries` falha quando um export sai `undefined`.

## 3. Dependências de terceiros

Bibliotecas de terceiros são `dependencies` nas versões exatas que o repositório fixa, uma cópia hoisted de cada (`linker = "hoisted"`). Os workspaces de auth não têm peers.

## 4. O catalog

Uma dependência de terceiros declarada por dois ou mais workspaces vem do `catalog` da raiz (B16): cada workspace escreve `"<name>": "catalog:"`, peers incluídos, e a versão exata mora só no `catalog` da raiz. Uma dependência de um único workspace mantém a versão exata no próprio `package.json`.

O catalog alinha declarações, não resoluções: quando o `bun.lock` mostra uma segunda versão de um pacote do catalog, adicione uma entrada `"<name>": "catalog:"` em `overrides` na raiz (como o `vite`), nunca uma por entrada de antemão. O `package.json` da raiz guarda só `catalog` e `overrides`.

Nada aqui é publicado. Uma família extraída para um pacote só se publica com `bun publish` ou `bun pm pack`, que escrevem a versão do catalog no lugar de `catalog:`.

## 5. Peers

Um peer existe só para o que o consumidor fornece, e se declara como todo outro campo: `catalog:` quando a dependência é compartilhada, a versão exata quando não.

Os peers de hoje:

- `react`, `react-dom` e `@base-ui/react` do `@tc96/ui`.
- `react` e `react-dom` do `@tc96/test-kit`.
- Os peers opcionais do `@tc96/database` (`peerDependenciesMeta`): `@electric-sql/pglite` (`catalog:`) para `./testing` e `drizzle-seed` (`0.3.1`, declarado só por esse workspace) para `./seeds`.

## 6. Comandos

- Confira o campo `name` no `package.json` de cada pacote (`@tc96/<name>`) antes de usar `--filter`; pule o da raiz.
- Rode `bun install` na raiz depois de adicionar uma dependência. Para adicionar a um único pacote: `bun add <dep> --filter @tc96/<name>`; quando o `catalog` da raiz já a lista, o Bun escreve `catalog:` sozinho.
- Quando um segundo workspace passa a usar uma dependência, mova-a para o catalog: `bun add <dep>@<exact> --catalog` a partir do novo workspace (escreve a versão exata no `catalog` da raiz e `catalog:` só nesse workspace), e troque a versão literal do primeiro workspace por `catalog:`, ou o B16 falha. Também vale editar o `catalog` da raiz e os dois manifestos à mão. Depois, `bun install`.
- Um bump de versão edita só o `catalog` da raiz. O `@types/bun` sobe junto com o `packageManager` (e com o Bun dos Dockerfiles).
- `bun install --frozen-lockfile` no CI barra um lockfile desatualizado, não duas declarações da mesma biblioteca: quem barra é o B16.

## 7. Build compartilhado e `@tc96/config`

Não escreva um runner de build compartilhado nem um `build.ts` por app enquanto só um app usa a receita. Extraia um só quando dois ou mais apps repetem as mesmas flags não triviais, e então em um pacote de tooling próprio, nunca no `@tc96/config`: o `@tc96/config` guarda só config estática (tsconfig), sem código de runtime, dependências nem testes.

Os tsconfigs não usam `paths`: estendem `@tc96/config/tsconfig.base.json`, ou `tsconfig.react.json` para React.
