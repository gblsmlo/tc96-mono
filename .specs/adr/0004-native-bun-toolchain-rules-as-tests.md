# 0004. O tc96-core usa o tooling nativo do Bun (`bun fmt`, `bun check`, `bun lint` quando estável); as regras de fronteira são testes; o Vite+ sai do core

- **Status:** Accepted (dono, na conversa de 2026-11-07)
- **Estendida por:** ADR-0008 (o template também usa o Bun como runtime e toolkit).
- **Date:** 2026-11-07
- **Origin:** conversa do dono de 2026-11-07 ("remova vite+ e adicione bun lint e bun format"), com as duas respostas dele às perguntas do planejador
- **Supersedes:** none. Refina a invariante 2 do ADR-0003 (a direção da família passa a ser provada por teste, não pelo lint do `vite.config.ts`) e o princípio 4 de `.specs/ROADMAP.md` ("mesma toolchain nos dois lados"), ver Contexto.

## Context

O tc96-core nasceu com Vite+ (`vp lint` = oxlint, `vp check` = oxfmt), copiado do tc96-mono (`tc96-mono/AGENTS.md:3`, `tc96-mono/vite.config.ts`), com a direção da família em `no-restricted-imports` por pasta no `vite.config.ts`. O dono quer o tooling nativo do Bun (`https://bun.com/docs/lint`, `https://bun.com/docs/format`).

Fatos medidos em 2026-11-07:

- O Bun 1.3.14 instalado não tem `bun fmt` nem `bun lint` nativos: `bun lint` cai no script `lint` do `package.json`, e `bun fmt` responde "Script not found".
- O Bun 1.4.4 (estável, 2026-10-22) tem `bun fmt` (compatível com Prettier, configurado em `bunfig.toml [fmt]`) e `bun check` (type checker, desde a 1.4.3). Não tem `bun lint`: ele só existe no canary.
- Com os mesmos estilos (`printWidth 120`, `singleQuote`, `semi false`), `bun fmt --check` do 1.4.4 aprova os 41 arquivos do repo formatados pelo oxfmt. A troca de formatador é neutra.
- O `bunfig.toml` do 1.4.4 aceita as seções `[fmt]` e `[lint]`; um `[lint]` com `rules` e `overrides` não quebra `bun test` nem `bun fmt`.
- O linter nativo, quando estável, lê `bunfig.toml [lint]` com `[lint.rules]`, `[[lint.overrides]]` por glob e `no-restricted-imports` com `patterns` e `message`.
- A direção da família já é provada por teste em cada pacote: `packages/auth/*/test/entries.test.ts` (allowlist de imports por entrada e guard de bundle).
- Um script `lint` definido como `bun lint` recursaria no 1.4.4, porque o comando ausente cai no script de mesmo nome.

Este ADR não substitui decisão anterior. Ele refina duas: a invariante 2 do ADR-0003 deixa de ser provada pelo lint e passa a ser provada por teste; e o princípio 4 do `.specs/ROADMAP.md` passa a valer para Bun, `bun test`, PGlite e TypeScript, não para lint e formato.

## Decision

Vamos usar a toolchain nativa do Bun no tc96-core: `packageManager: bun@1.4.4`, `bun fmt` e `bun fmt --check` para formato (com `[fmt]` em `bunfig.toml`), e `tsc --noEmit` por pacote no gate de tipos, com `bun check` como atalho local. [GAP: trocar o `tsc --noEmit` do gate por `bun check` (mais rápido; o `tsc` continuaria só no build dos `.d.ts`)? — decides: dono]

Vamos remover `vite`, `vite-plus` e `vite.config.ts` do core.

Vamos não usar linter de terceiros. As regras que importam viram testes: a direção da família e a pureza das entradas em `packages/auth/*/test/entries.test.ts` (já existem), e um `scripts/boundaries.test.ts` com o mapa da família (quem pode importar quem; `forms` nunca importa `@tc96/ui`, `@base-ui/react` nem `lucide-react`) e a regra de que `packages/**` nunca importa `scripts/**`. O `bunfig.toml` ganha a seção `[lint]` com as regras antigas, preparada para o dia em que `bun lint` chegar ao estável; até lá não existe script `lint`.

Vamos montar o `check` da raiz como `bun run build && bun fmt --check && bun run typecheck && bun run test && bun run test:scripts`.

Os consumidores (tc96-mono, lemind-mono) seguem com Vite+ até decidirem. O princípio "mesma toolchain nos dois lados" passa a valer para Bun, `bun test`, PGlite e TypeScript, não para lint e formato.

**Axis that decided it:** operating cost

## Alternatives

| Alternative | Why it was discarded |
| --- | --- |
| (a) manter o Vite+ no core | O dono quer o tooling nativo, e o Vite+ traz um toolchain paralelo (oxlint, oxfmt, plugin `vite-plus`) para um repo sem app Vite. |
| (b) oxlint direto com `.oxlintrc.json` (que o `bun lint` futuro também lê) | Continua sendo um pacote de terceiros, e as regras que importam já são testes. |
| (c) `bun lint` do canary nos scripts | O canary muda sem aviso e quebraria o CI. |
| (d) esperar o `bun lint` estável para sair do Vite+ | Formato e tipos já são nativos hoje, e a direção já é testada. |

## Consequences

- **Gains:** um toolchain só (Bun) como fonte única de verdade; formato idêntico ao atual, sem reformatar nada; regras de fronteira executáveis e visíveis como testes, não escondidas num config de lint; `[lint]` pronto para ligar o `bun lint` com um script.
- **Costs:**
  - até o `bun lint` estável, as regras genéricas de qualidade do oxlint (correctness, suspicious) não rodam;
  - `bun fmt` não formata `.astro` (irrelevante no core);
  - o Bun local sobe para 1.4.4, que também roda os consumidores pinados em 1.3.14 e 1.4.2 (não medido além de `bun --version`);
  - divergência de tooling entre o core (Bun nativo) e os consumidores (Vite+) até eles decidirem;
  - a seção `[lint]` fica sem validação no estável: só é validada com `bunx bun@canary lint` como sonda local, fora do CI;
  - (proposed) um pacote novo da família só fica sob a regra de fronteira depois de entrar no mapa de `scripts/boundaries.test.ts`; sem o lint genérico, um import fora do mapa passa até alguém incluir o pacote no mapa.
- **Verifiable invariants:**
  1. `bun fmt --check` passa no `check` da CI (`check.yml`). Tipo: static.
  2. Nenhum arquivo de `packages/auth/<x>/src/**` importa um pacote da família fora do mapa `schemas ← config ← api` e `schemas ← actions ← hooks ← forms`, e `forms` não importa `@tc96/ui`, `@base-ui/react` nem `lucide-react`. Tipo: unit (`scripts/boundaries.test.ts` e `packages/auth/*/test/entries.test.ts`, rodados por `bun run test:scripts` e `bun run test`).
  3. Nenhum arquivo de `packages/**` importa `scripts/**`. Tipo: unit (`scripts/boundaries.test.ts`).
  4. A raiz não depende de `vite` nem de `vite-plus`, e não existe `vite.config.ts`. Tipo: static (`scripts/boundaries.test.ts` lê o `package.json` da raiz).
  5. `packageManager` é `bun@1.4.4` e todo workflow lê a versão de `package.json` (`bun-version-file`). Tipo: static, rodado na CI.
  6. Quando `bun lint` chegar ao estável, `bunfig.toml [lint]` reproduz o mapa da família e o script `lint` entra no `check`. Tipo: não definido; hoje não há teste que a prove. [GAP: qual teste prova a invariante 6, e quando o `bun lint` estável entra no projeto? — decides: dono]

## Open questions

- [GAP: trocar o `tsc --noEmit` do gate por `bun check` (mais rápido; o `tsc` continuaria só no build dos `.d.ts`)? — decides: dono]
- [GAP: quando o `bun lint` chegar ao estável, ligar o script `lint` no `check` e validar a seção `[lint]`; qual teste prova a invariante 6? — decides: dono]
