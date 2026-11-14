# 0005. `@tc96/core` vira `@tc96/core-server`, a fachada do lado servidor da família auth, em lockstep e publicada por último

- **Status:** Superseded by ADR-0007 (dono, na conversa de 2026-11-14)
- **Date:** 2026-11-14
- **Origin:** `.specs/ARCHITECTURE.md` (seção 2, F5; seções 3.3 e 5; seção 6, itens 3, 4 e 6), conversa do dono de 2026-11-14
- **Supersedes:** none

## Context

O umbrella `@tc96/core` (`packages/core`) é hoje só um `export *` de `@tc96/core-auth-config` e `@tc96/core-auth-api` (`packages/core/src/index.ts`), sem código próprio. Ele existe para que uma api Elysia importe `createAuth`, `authEnv`, `Auth` e `authPlugin` de um pacote só. O problema é o nome. Na taxonomia de `.specs/ARCHITECTURE.md` (seção 3), `core` é o kind do contrato de domínio isomórfico, e este pacote é do lado servidor. O nome engana os agents sobre onde colocar código (`ARCHITECTURE.md`, seção 2, F5). O `AGENTS.md` e o `bunfig.toml` já citam este ADR como ADR-0005, mas `.specs/adr/` vai até o 0004: o arquivo nunca existiu.

Três forças decidiram o escopo:

- Peers são por pacote (ADR-0003). Se a fachada incluísse `schemas`, o `database` do consumidor puxaria `elysia` e `better-auth`. Se incluísse os clientes, a api puxaria `react`. Por isso `schemas`, `actions`, `hooks` e `forms` ficam fora, de propósito.
- Nada foi publicado (F7). Renomear antes da primeira publicação, `core-auth-v0.1.0` (T22), não quebra consumidor publicado. A T22 espera a onda 4 do `ARCHITECTURE.md`.
- O escopo da fachada (item 4 da seção 6) e a regra de não importar entre famílias (item 6) foram delegados pelo dono ao planejador, que escolheu a opção conservadora e padrão do mercado: cada pacote de escopo direto é importado pelo próprio nome (`@aws-sdk/client-*`, `@tanstack/*`), e a fachada só cresce com ADR.

A decisão veio da conversa do dono de 2026-11-14. Este ADR nasce `Proposed`; só a resposta explícita do dono o torna `Accepted`.

## Decision

Vamos renomear `@tc96/core` (`packages/core`) para `@tc96/core-server` (`packages/core-server`) na onda 4 do `ARCHITECTURE.md`, antes da primeira publicação, e tratá-lo como a fachada do lado servidor da família auth, de kind `sdk`. Esse kind é o da taxonomia de `ARCHITECTURE.md` (seção 3), que será fixada no ADR-0006. A fachada re-exporta com `export *` só os pacotes sdk da família (`@tc96/core-auth-config` e `@tc96/core-auth-api`), não tem código próprio, sai em lockstep com a família sob a tag `core-auth-vX.Y.Z` e é publicada por último.

Vamos manter `schemas` e os clientes (`actions`, `hooks`, `forms`) fora da fachada. Nenhum membro da família a importa, porque isso criaria um ciclo. As famílias da fase 3 (`database`, `env`, `http`, `observability`) também ficam fora: são importadas direto (`@tc96/core-database`, `@tc96/core-env` e assim por diante), como `@aws-sdk/client-*`. Ampliar a fachada exige um ADR novo, e então ela ganha tag e faixas de compatibilidade próprias.

**Axis that decided it:** boundary

## Alternatives

| Alternative | Why it was discarded |
| --- | --- |
| Sem fachada: a api importa `@tc96/core-auth-config` e `@tc96/core-auth-api` separadamente | O dono quer um import só para a api Elysia, e a fachada existe por isso. |
| Manter o nome `@tc96/core` | O nome sugere o kind `core` (o contrato isomórfico do domínio) e confunde os agents sobre onde colocar código (`ARCHITECTURE.md`, seção 2, F5). |
| Uma fachada para todas as famílias (`database`, `env`, `http` e `observability` também) | Tiraria a fachada do lockstep de uma família e pediria tag e matriz de compatibilidade próprias. O padrão conservador é importar cada pacote de escopo direto. |
| Fachada que inclui os clientes (`actions`, `hooks`, `forms`) | A api passaria a puxar `react` como peer, o que a regra de peers por pacote (ADR-0003) não permite. |

## Consequences

- **Gains:** uma api Elysia importa o servidor da auth de um pacote só. O nome diz o kind (`sdk`, lado servidor), e os agents deixam de ler `core` como kernel. O `database` e a api do consumidor ficam livres de peers que não usam. A correção do nome acontece antes de qualquer publicação, então nenhum consumidor quebra.
- **Costs:**
  - a renomeação muda os imports do worktree `core-umbrella-adoption` do tc96-mono (`ARCHITECTURE.md`, seção 4, onda 4);
  - (proposed) o mapa de release e o de fronteiras (`scripts/auth-family.ts` e `bunfig.toml [lint]`) e o `AGENTS.md` trocam o nome e o diretório;
  - (proposed) quem usa tabelas ou os clientes importa mais de um pacote; a fachada não é o ponto de entrada de tudo;
  - (proposed) cada release da família publica mais um tarball, com a versão da família. A fachada sai por último, então uma falha nela deixa a família já publicada sem a fachada;
  - (proposed) crescer a fachada custa um ADR, uma tag e uma matriz de compatibilidade próprias, e o consumidor que usa `database` ou `env` importa cada pacote pelo nome.
- **Verifiable invariants:**
  1. `packages/core-server/src/index.ts` é o único arquivo-fonte do pacote, e só tem `export *` de pacotes sdk da família auth. Tipo: static. Provado por `test/entries.test.ts`, que bundla a entrada e fixa a lista de exports, e pelo runner de fronteiras (`scripts/boundaries.test.ts`, depois `packages/tooling/boundaries`). Roda em `bun run test` e `bun run test:scripts`.
  2. Cada valor re-exportado é o próprio valor do membro, por identidade (`===`). Tipo: unit. Provado por `test/umbrella.test.ts`, rodado por `bun run test`.
  3. A fachada é o último pacote da ordem de publicação de `auth`. Tipo: unit. Provado pelo teste do runner de release (`scripts/release.test.ts`, depois `packages/tooling/release`), rodado por `bun run test:scripts`.
  4. Nenhum membro da família importa `@tc96/core-server`. Tipo: static (runner de fronteiras `packages/tooling/boundaries`, CORE-04). A fachada tem `family: null`, então um membro que a importe viola a regra 5 da seção 3.1 de `ARCHITECTURE.md` (nenhum import entre famílias), e a regra 6, explícita, diz que ninguém importa uma fachada; o grafo acíclico das `dependencies` pega o mesmo caso (Proposta do planejador, 2026-11-14).

## Open questions

- Fechada pelo planejador em 2026-11-14 (Proposta): o runner de fronteiras prova a invariante 4 pela regra 6 da seção 3.1 de `.specs/ARCHITECTURE.md` (ninguém importa uma fachada) e pela regra 5 (nenhum import entre famílias).
