# 0006. Cada workspace declara família, kind e plataforma no campo `tc96`; as fronteiras, a release e o `[lint]` saem dele

- **Status:** Accepted (dono, na conversa de 2026-11-14, ao aceitar os kinds); refinada pela ADR-0007 (taxonomia do template)
- **Date:** 2026-11-14
- **Origin:** `.specs/ARCHITECTURE.md`, seções 3, 4.1 e 6 (decisões do dono de 2026-11-14)
- **Supersedes:** none. Refina o ADR-0003 (a direção passa a sair das dependências declaradas e da matriz, não de um mapa escrito à mão) e o ADR-0004 (os testes de fronteira saem de `scripts/` para `packages/tooling/boundaries`). Nenhum dos dois é substituído.

## Context

O tc96-core tem a mesma regra de fronteira em duas listas escritas à mão: o mapa `AUTH_FAMILY_BOUNDARIES` em `scripts/auth-family.ts:23` e o `[lint]` de `bunfig.toml:24`, que repete o mapa com `no-restricted-imports` por pasta. A lista `AUTH_PACKAGES` (`scripts/auth-family.ts:8`) e o prefixo `core-auth-v` (`scripts/auth-family.ts:38`) também são escritos à mão e conhecem só a família auth. A fase 3 traz quatro famílias novas (`database`, `env`, `http`, `observability`). Com a cópia manual, seriam dez mapas para manter.

A plataforma também não tem lugar certo. Os pacotes `actions`, `hooks` e `forms` rodam no navegador e mesmo assim compilam com `--target node` (`packages/auth/{actions,hooks,forms}/package.json:27`), porque a plataforma hoje é do pacote inteiro, e não de cada entrada. `scripts/` tem `tsconfig.json` mas não tem `package.json`, então as dependências dele são implícitas. Os testes de empacotamento e de entradas estão copiados dentro de cada pacote publicado.

Os modelos de referência são o Nx (tipos de biblioteca e tags com `@nx/enforce-module-boundaries`), o Turborepo e o create-t3-turbo (o diretório `tooling/`), o corte servidor/cliente do Better Auth e o FSD v2.1, já adotado no ADR-0003. Este ADR não inventa um quarto modelo (ARCHITECTURE.md, seção 1).

A ADR-0005 (`.specs/adr/0005-core-server-facade.md`, a fachada `@tc96/core-server`) foi escrita junto com esta.

As decisões do dono de 2026-11-14 estão na seção 6 de `ARCHITECTURE.md`. Esta ADR nasce `Proposed`; o aceite formal é do dono e ainda não foi dado.

## Decision

Vamos dar a todo workspace do tc96-core uma família e um kind, e declarar a plataforma de cada entrada do `exports`, tudo no campo `tc96` do `package.json`:

- **kind:** `core`, `sdk`, `client`, `runner` ou `kit`, com as definições da seção 3 de `ARCHITECTURE.md`. Publicado = core + sdk + client. Tooling = runner + kit.
- **plataforma por entrada:** `isomorphic`, `browser` ou `server`. O alvo do `bun build` é `browser` para isomorphic e browser, e `node` para server.
- **fonte única:** o campo `tc96` é a única fonte do runner de fronteiras, do runner de release e dos pack checks. `AUTH_PACKAGES` e `AUTH_FAMILY_BOUNDARIES` deixam de ser escritos à mão em `scripts/auth-family.ts`. O schema completo do campo (tipos, valores aceitos e a recusa de um campo ausente ou inválido) está na spec da CORE-04 (`.specs/features/CORE-04-architecture/spec.md`).
- **fronteiras:** a matriz de dependências da seção 3.1 e as cinco regras dela: (1) kit só em `devDependencies` de `test/**`; (2) ninguém importa um runner; (3) as arestas são dependências declaradas, e o grafo é acíclico; (4) sdk e client nunca se importam; (5) nenhum `src/**` importa pacote de outra família, em nenhum kind. Abrir uma aresta entre famílias pede ADR nova. A regra 5 é o default de `depConstraints` do Nx.
- **tooling:** vai para `packages/tooling/<nome>`, a convenção da fábrica (como no lemind-mono). `packages/config` fica, e `scripts/` deixa de existir. Todo workspace declara `family` explicitamente: `null` no tooling genérico (`packages/tooling/*`, `packages/config`) e na fachada, e o nome da família num kit da família (`packages/auth/testing`: `family: 'auth'`). Um campo ausente é erro do runner (Proposta do planejador, 2026-11-14).
- **`bunfig.toml [lint]`:** gerado pelo runner de fronteiras a partir do manifesto, não copiado à mão.
- **layout:** uma pasta por família, que é a unidade de release. O kind fica no manifesto, não na pasta.

Exemplo do campo num pacote de família e na fachada (a fachada é sdk sem família própria):

```jsonc
// packages/auth/actions/package.json
"tc96": { "family": "auth", "kind": "client", "platform": { ".": "browser", "./server": "server" } }

// packages/core-server/package.json
"tc96": { "family": null, "kind": "sdk", "facade": ["auth"], "platform": { ".": "server" } }
```

**Axis that decided it:** boundary

## Alternatives

| Alternative | Why it was discarded |
| --- | --- |
| Pastas por kind (`packages/core/*`, `packages/sdk/*`, `packages/clients/*`) | A unidade de release é a família (lockstep, tag `core-auth-v`). Uma família ficaria espalhada por três pastas. O kind vai no manifesto, e a família no caminho. |
| Pacote novo `@tc96/core-auth-bff` para os handlers de servidor | Nenhum consumidor usa os handlers ainda, e eles não têm peers próprios, que era o motivo de pacote separado no ADR-0003. Uma entrada `./server` deixa a plataforma explícita sem um sétimo membro. |
| `tooling/` na raiz, como no create-t3-turbo | O tc96-mono e o lemind-mono usam `packages/tooling/*`, e a fábrica fica com uma convenção só. |
| Manter o mapa de fronteiras à mão e só copiá-lo para a fase 3 | Já são duas fontes (`scripts/auth-family.ts` e `bunfig.toml [lint]`). Com cinco famílias seriam dez. |
| `sdk` para tudo o que é publicado, com subtipos `sdk-server` e `sdk-client` | Esconde no sufixo o corte que importa: dentro ou fora do processo da api. O dono aceitou os cinco kinds em 2026-11-14. |
| Fachada única para todas as famílias (`@tc96/core-server` re-exporta `database`, `env`, `http`) | Tiraria a fachada do lockstep de uma família e exigiria tag e matriz de compatibilidade próprias. O padrão do mercado importa cada pacote de escopo direto, e a fachada só cresce com ADR. |
| Core de uma família importando core de outra | Acopla os ciclos de release das famílias. A injeção no consumidor (ADR-0002) já resolve os casos conhecidos. |

## Consequences

- **Gains:** uma fonte para fronteira, release e pack checks. Um import fora da matriz, ou não declarado, faz um teste falhar, em vez de depender de revisão. A plataforma fica explícita por entrada, e um `node:*` numa entrada `browser` vira erro. Uma família nova entra no registro de release sem editar o runner (teste da onda 3). Um diff de `package.json` mostra uma aresta nova.
- **Costs:**
  - Duas mudanças de API pública: `@tc96/core` vira `@tc96/core-server` (`packages/core` vira `packages/core-server`), e `actions` ganha a entrada `./server`. Os imports do worktree `core-umbrella-adoption` do tc96-mono entram na mudança.
  - Cinco ondas de trabalho (`ARCHITECTURE.md`, seção 4) antes da primeira publicação `core-auth-v0.1.0`, que espera as ondas 1 a 4. Os testes de tooling repetidos entre pacotes migram para `packages/tooling/test-kit` e `packages/tooling/package-checks`.
  - A regra 5 obriga a composição entre famílias por injeção no consumidor (`authSchema({ users })`, `createAuth(db, …)`, ADR-0002). Um caso que hoje seria um import vira fiação no consumidor, e cada aresta nova pede ADR.
  - (proposed) Cada `package.json` ganha um campo a mais, e a falta dele é erro de CI, não de revisão.
  - (proposed) A ordem de publicação passa a sair do grafo de `dependencies`: uma aresta nova muda a ordem de release sem que alguém a escolha.
  - (proposed) O `bunfig.toml [lint]` deixa de ser editado à mão: quem muda uma regra de fronteira muda o campo `tc96` do pacote, e o `[lint]` é regenerado.
- **Verifiable invariants:**
  1. Todo workspace tem `tc96.kind`, e o publicado tem também `tc96.family` (ou `facade`). Tipo: unit (runner de fronteiras).
  2. Nenhum `src/**` viola a matriz da seção 3.1, e todo import de pacote está declarado. Tipo: static (runner de fronteiras).
  3. Nenhuma entrada usa API proibida para a sua plataforma. Tipo: static (`checkEntries`).
  4. Nenhum pacote publicado tem kit ou runner em `dependencies` ou `peerDependencies`, e todo pacote `private` fica fora do registro de release. Tipo: unit (pack test e runner de release).
  5. `bunfig.toml [lint]` é igual ao que o runner gera. Tipo: unit.
  6. A ordem de publicação de `auth` é a mesma de hoje (`schemas`, `config`, `api`, `actions`, `hooks`, `forms`, depois `@tc96/core-server`). Tipo: unit (runner de release).
  7. Nenhum `src/**` importa pacote de outra família, e a fachada re-exporta só pacotes sdk das famílias listadas em `facade`. Tipo: static (runner de fronteiras).

## Open questions

