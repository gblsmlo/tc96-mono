---
feature: core-architecture
id: CORE-04
status: Draft
roadmap: .specs/ROADMAP.md (fase 1)
depends: CORE-01, CORE-03
adr: ADR-0003, ADR-0004, ADR-0005, ADR-0006
---

# CORE-04 · Arquitetura do monorepo do tc96-core: kinds, manifesto `tc96`, fronteiras, kits, runners e corte servidor/cliente

Legenda dos rótulos: **Fato** = lido no código, com `caminho:linha` relativo à raiz do tc96-core (worktree `core-umbrella`); **Decidido** = o desenho de `.specs/ARCHITECTURE.md` (seções 3 e 4, com as lacunas fechadas pelo dono em 2026-11-14, seção 6), transcrito sem redesenho; **`(proposed)`** = corte, ordem, nome ou forma que o redator derivou e que ninguém decidiu ainda; **Lacuna** = `[GAP: ... — decides: quem]`. Tudo o que não leva marca em "Fornece" é Decidido. Esta feature cobre as ondas 1 a 5 da seção 4 do `ARCHITECTURE.md`. A onda 0 são as ADRs `.specs/adr/0005-core-server-facade.md` (a fachada `@tc96/core-server`) e `.specs/adr/0006-monorepo-kinds-manifest-and-tooling.md` (kinds, plataformas, manifesto `tc96`, matriz, `packages/tooling`, `[lint]` gerado); as duas estão sendo escritas em paralelo e são citadas aqui sem ter sido lidas, então esta spec as trata como Proposed.

### Resumo

O tc96-core passa a declarar, em cada `package.json`, a família, o kind (`core`, `sdk`, `client`, `runner`, `kit`) e a plataforma de cada entrada do `exports` (campo `"tc96"`). Esse campo é a única fonte de quatro runners e kits novos em `packages/tooling/*`: `@tc96/boundaries` (matriz de dependências, plataforma por entrada e `bunfig.toml [lint]` gerado), `@tc96/package-checks` (`checkPackedTarball` e `checkEntries`), `@tc96/test-kit` (PGlite, happy-dom e Testing Library) e `@tc96/release` (release por família, com o registro derivado do manifesto), mais o kit `@tc96/core-auth-testing` (fixture de schema da família auth). `scripts/` deixa de existir. Antes da primeira publicação, a fachada do lado servidor vira `@tc96/core-server`, `@tc96/core-auth-actions` ganha a entrada `./server` com os handlers de BFF, e cada entrada compila para a sua plataforma. `AGENTS.md` e `README.md` passam a ensinar onde vai um código novo.

### Objetivos e não objetivos

- **Objetivos:**
  1. Onda 1: o campo `tc96` em todo workspace e `@tc96/boundaries`, que checa a matriz 3.1, as regras 1 a 5 e a plataforma por entrada, e gera `bunfig.toml [lint]`; `AUTH_FAMILY_BOUNDARIES` e `scripts/boundaries.test.ts` saem.
  2. Onda 2: `@tc96/test-kit`, `@tc96/package-checks` e `@tc96/core-auth-testing`; os 7 pack tests e os 6 entries tests viram specs curtas; `db.ts`, `dom.ts`, `testing-library.ts`, `schema.ts` e a fixture SQL deixam de existir dentro dos pacotes publicados.
  3. Onda 3: `@tc96/release` (move `scripts/release.ts` e `release.test.ts`) com o registro derivado do manifesto e a tag `core-<família>-vX.Y.Z`; `packages/tooling/consumer-check` criado como casa da CORE-02; `scripts/` removido; `test:scripts` vira `test:tooling`.
  4. Onda 4: `packages/core` → `packages/core-server` (`@tc96/core` → `@tc96/core-server`, ADR-0005); entrada `./server` em `actions`; alvos de build por plataforma. Tudo antes da primeira publicação (a T22 espera).
  5. Onda 5: `AGENTS.md` com a seção "Kinds e onde vai um código novo" e o layout novo; `README.md` com o layout; `.specs/ROADMAP.md` fase 3 com o kind de cada pacote novo.
- **Não objetivos:**
  - As ADRs 0005 e 0006, esta spec e o `tasks.md`, e as linhas da CORE-04 e da T22 no `ROADMAP.md`: onda 0, do planejador e do dono.
  - A auditoria da onda 6 (`monorepo-audit`) e o `git-ship` da pilha de PRs: fora desta spec; os achados da onda 6 viram tarefas depois.
  - Branch e PR: fora de escopo por enquanto (decisão 7 do dono).
  - A publicação `core-auth-v0.1.0` (T22): o dono a segura até o fim da onda 4; esta feature não publica nada.
  - O conteúdo do consumer check (git, tarballs, relatório): é da CORE-02; aqui só nasce o workspace vazio.
  - As famílias da fase 3 (`database`, `env`, `http`, `observability`): só o registro por manifesto as comporta; os pacotes são de outras features.
  - Um sétimo pacote `@tc96/core-auth-bff` e qualquer fachada para outras famílias: descartados (ver alternativas).
  - Mudança de comportamento em `actions`, `hooks`, `forms`, `config`, `api` e `schemas`, além do corte `.` / `./server` do item 6.

### Consome

| Item | De quem | Onde está definido |
| --- | --- | --- |
| Taxonomia (kinds, plataformas, matriz 3.1, regras 1 a 5, manifesto 3.2, layout 3.3, árvore 3.5) e as decisões do dono de 2026-11-14 | planejador e dono | `.specs/ARCHITECTURE.md` (seções 3, 4 e 6); ADR-0006 (a escrever) |
| Fachada `@tc96/core-server`, só do sdk da família auth, em lockstep com ela | ADR-0005 (a escrever) | `.specs/adr/0005-core-server-facade.md`; `.specs/ARCHITECTURE.md` (seção 6, itens 3 e 4) |
| Direção da família auth (`forms → hooks → actions → schemas`, `api → config → schemas`), barrels com `export *`, `exports` fechados | CORE-01, CORE-03, ADR-0003 | `AGENTS.md:16-21`; `.specs/features/CORE-03-auth-client/spec.md` |
| Toolchain Bun e regras de fronteira como testes | ADR-0004 | `AGENTS.md:3`, `:22` |
| Pack tests, entries tests, `db.ts`, `dom.ts` e os checks de fronteira e de release de hoje, que esta feature move e generaliza | tc96-core | linhas em "O que já existe" |
| `bun.lock` com a versão de cada workspace (o `release` o lê) | Bun 1.4.4 | `scripts/release.ts:117-133`; `AGENTS.md:34` |
| `bunfig.toml [lint]`, preparado para o `bun lint` de um Bun estável | Bun (canary) | `bunfig.toml:16-111` |
| Branch `feat/core-auth-web` do tc96-mono (só `redirectTo` de `actions`) e o worktree `core-umbrella-adoption` do tc96-mono (importa `@tc96/core`) | tc96-mono | `.specs/ARCHITECTURE.md` (F1, onda 4); `tc96-mono/apps/web/src/features/auth/pages/sign-in-page.tsx:1` |
| `publish.yml`, `release-check.yml`, `check.yml` (leem `scripts/` hoje) | tc96-core | `.github/workflows/`; nenhum foi lido para esta spec (ver as decisões do planejador, no fim) |

### Fornece

#### 1. O manifesto `tc96` (onda 1)

- **Shape:** campo `"tc96"` no `package.json` de todo workspace. Os workspaces são os da lista `workspaces` da raiz (`package.json:5-9`); a raiz (`tc96-core`) não é workspace e não tem o campo.
  ```ts
  type Tc96Kind = 'core' | 'sdk' | 'client' | 'runner' | 'kit'
  type Tc96Platform = 'isomorphic' | 'browser' | 'server'
  type Tc96Manifest = {
    family: string | null
    kind: Tc96Kind
    platform?: Record<string /* exports entry: '.', './server', './tables' */, Tc96Platform>
    facade?: string[] // the families this package re-exports (`['auth']`)
    forbidden?: string[] // npm names the workspace never imports, with their subpaths (`forms`: its UI kits)
  }
  ```
  O nome `forbidden` é o exemplo dado pelo dono para a lista de `forms` (ver as decisões do planejador, no fim).
  Exemplos:
  ```jsonc
  // packages/auth/actions/package.json
  "tc96": { "family": "auth", "kind": "client", "platform": { ".": "browser", "./server": "server" } }
  // packages/core-server/package.json: a fachada é sdk, sem família própria, e diz o que re-exporta
  "tc96": { "family": null, "kind": "sdk", "facade": ["auth"], "platform": { ".": "server" } }
  // packages/auth/forms/package.json (a lista que hoje vive em AUTH_FAMILY_BOUNDARIES.forms.forbidden)
  "tc96": { "family": "auth", "kind": "client", "platform": { ".": "browser" }, "forbidden": ["@tc96/ui", "@base-ui/react", "lucide-react"] }
  ```
- **Valores por workspace:**

  | Workspace | `family` | `kind` | `platform` |
  | --- | --- | --- | --- |
  | `@tc96/core-auth-schemas` | `auth` | `core` | `./tables`, `./validators`: `isomorphic` |
  | `@tc96/core-auth-config`, `@tc96/core-auth-api` | `auth` | `sdk` | `.`: `server` |
  | `@tc96/core-auth-actions` | `auth` | `client` | `.`: `browser`, `./server`: `server` |
  | `@tc96/core-auth-hooks`, `@tc96/core-auth-forms` | `auth` | `client` | `.`: `browser` |
  | `@tc96/core-auth-testing` (privado) | `auth` | `kit` | sem `exports` publicados |
  | `@tc96/core-server` | `null` (com `facade: ['auth']`) | `sdk` | `.`: `server` |
  | `@tc96/config` (privado) | `null` | `kit` | |
  | `@tc96/test-kit`, `@tc96/package-checks` (privados) | `null` | `kit` | |
  | `@tc96/boundaries`, `@tc96/release`, `@tc96/consumer-check` (privados) | `null` | `runner` | |

- **Invariants:**
  - todo workspace tem `tc96.kind`;
  - um workspace publicado (`private: false`) tem `tc96.family` não nulo ou `tc96.facade`, e `tc96.platform` com uma chave para cada chave de `exports`, nem mais nem menos (invariante 1 do `ARCHITECTURE.md`, 4.1);
  - o manifesto é a única fonte de família, kind e plataforma para o runner de fronteiras, o runner de release e os pack e entries tests: nenhuma lista de pacotes escrita à mão (`AUTH_PACKAGES`, `AUTH_FAMILY_BOUNDARIES`) sobrevive;
  - `facade` só aparece num workspace `kind: 'sdk'`, `family: null`, publicado (proposed, derivado do exemplo da fachada).
- **Errors:** manifesto ausente, `kind` ou plataforma fora dos valores, entrada de `exports` sem plataforma, plataforma sem entrada de `exports` e publicado sem `family` nem `facade` falham o teste de `@tc96/boundaries` com a mensagem `<caminho do package.json>: <o que falta> (<regra>)` (proposed; a entrada não especifica o texto).

#### 2. `@tc96/boundaries` (`packages/tooling/boundaries`, onda 1)

- **Shape:**
  - `package.json`: `name` `@tc96/boundaries`, `private: true`, `tc96` `{ family: null, kind: 'runner' }`. Move `scripts/boundaries.test.ts` para cá e o substitui, junto com `AUTH_FAMILY_BOUNDARIES` de `scripts/auth-family.ts:23-34`.
  - Lê o `package.json` de todos os workspaces (a lista `workspaces` da raiz, proposed) e os arquivos de `src/**` e `test/**` de cada um.
  - CLI: `bun packages/tooling/boundaries --write-lint` regenera `bunfig.toml [lint]`; o teste falha quando o `bunfig.toml` difere do que o runner gera. O ponto de entrada de um diretório (`bun <diretório>`) não está definido (ver as decisões do planejador, no fim).
- **Matriz 3.1** (o que um `src/**` pode importar; as arestas são as `dependencies` declaradas e o grafo é acíclico):

  | de ↓ / para → | core | sdk | client | kit | runner |
  | --- | --- | --- | --- | --- | --- |
  | **core** | ✔ abaixo na família | ✘ | ✘ | ✘ | ✘ |
  | **sdk** | ✔ | ✔ abaixo na família (a fachada: só sdk, sem código próprio) | ✘ | ✘ | ✘ |
  | **client** | ✔ | ✘ | ✔ abaixo na família | ✘ | ✘ |
  | **kit** | ✔ | ✘ | ✘ | ✔ | ✘ |
  | **runner** | ✔ | ✔ | ✔ | ✔ | ✘ |

- **Checagens** (cada uma com fixture que prova a recusa, como as 13 violações do teste de hoje):

  | # | Regra | O que falha |
  | --- | --- | --- |
  | B1 | Manifesto (invariante 1) | os casos do item 1 |
  | B2 | Matriz 3.1 | um import de `src/**` de um kind para um kind marcado ✘ (por exemplo client → sdk) |
  | B3 | Regra 3: declarado | um import de pacote em `src/**` que não está em `dependencies` nem `peerDependencies` do `package.json` do workspace |
  | B4 | Regra 3: acíclico | um ciclo no grafo das dependências declaradas entre workspaces |
  | B5 | Regra 4: sdk e client | qualquer import entre sdk e client, nos dois sentidos |
  | B6 | Regra 5: família | um `src/**` importa um pacote de outra família, em qualquer kind (Decidido, seção 6 item 6) |
  | B7 | Regra 1: kit e runner | um kit ou runner em `dependencies` ou `peerDependencies` de um workspace publicado; um kit em `src/**` de um publicado (em `test/**` é permitido, declarado em `devDependencies`) |
  | B8 | Regra 2: runner | qualquer import de um runner, em `src/**` ou `test/**` |
  | B9 | Plataforma por entrada | a tabela abaixo |
  | B10 | Fachada (invariante 7) | a fachada importa algo que não seja um pacote sdk de uma família listada em `facade`; a fachada tem código além do barrel `export *` |
  | B11 | `forbidden` | um import de `tc96.forbidden` (o subcaminho incluso): `forms` nunca importa `@tc96/ui`, `@base-ui/react` nem `lucide-react` |
  | B12 | Raiz sem Vite+ | `vite` ou `vite-plus` em qualquer campo de dependência, `overrides`, `resolutions`, `catalog`, `catalogs` e `workspaces.catalog(s)` do `package.json` da raiz, ou um `vite.config.{ts,mts,js,mjs}` |
  | B13 | `[lint]` gerado (invariante 5) | `bunfig.toml [lint]` diferente do que `--write-lint` escreve |

  Plataforma por entrada (B9; a tabela de plataformas da seção 3 do `ARCHITECTURE.md`):

  | Plataforma | Pode usar | Não pode usar | Alvo do `bun build` |
  | --- | --- | --- | --- |
  | `isomorphic` | só dependências declaradas | `node:*`, `bun`, `Bun.*`, `window`, `document` | `browser` |
  | `browser` | DOM, React | `node:*`, `bun`, `Bun.*` | `browser` |
  | `server` | `node:*`, `fetch`, `Request`/`Response` | `window`, `document`, React | `node` |

  O pedido resume B9 como "isomorphic/browser sem `node:*`/`bun`; server/isomorphic sem `window`/`document`"; a tabela acima é a completa e vale (acrescenta `Bun.*` e, para `server`, React).
- **Leitura dos arquivos (mantida do teste de hoje, `scripts/boundaries.test.ts:25-93`):** lê o texto do fonte; conta `import … from`, `export … from`, `import '…'` e `import('…')`, com `import type` incluso (a direção é sobre a dependência, não só sobre o bundle); um especificador dentro de uma string conta também; varre `packages/**/src/**/*.{ts,tsx}` e `packages/**/test/**/*.{ts,tsx}`, pulando `dist`, `node_modules`, `.test-output` e `drizzle`; o nome do pacote de `@scope/name/sub` é `@scope/name`.
- **Derivações (proposed):**
  - Declarado, B3: um import só de tipo (`import type`) também é satisfeito por `devDependencies`, porque `actions` declara `better-auth` só em `devDependencies` (`packages/auth/actions/package.json:35-40`) e o entries test de hoje o aceita como tipo (`packages/auth/actions/test/entries.test.ts:12-16`). Um import de valor exige `dependencies` ou `peerDependencies`. Em `test/**`, `devDependencies` também vale.
  - `test/**` é checado só por B7 (kit em `devDependencies`) e B8; B11 lê só `src/**`, porque os testes de `forms` citam os pacotes proibidos dentro de strings (revisão da onda 1, 2026-11-14); a matriz e a regra de família valem para `src/**`, como no teste de hoje (`scripts/boundaries.test.ts:61-66`).
  - Uma origem com `family: null` (kit, runner, fachada) só é checada pela matriz e por B10; B6 compara duas famílias não nulas.
  - Um especificador de módulo nativo do Node sem o prefixo (`fs`, `path`) conta como `node:*` em B9.
  - A detecção de `window`, `document`, `Bun.*` e React em B9 lê o texto do fonte, como os demais checks (um acerto em string ou comentário é violação até prova em contrário); a entrada não define outro método.
  - O check "`packages/**` nunca importa `scripts/**`" (`scripts/boundaries.test.ts:51-56`, `bunfig.toml:33-40`) é substituído por B8, porque `scripts/` deixa de existir e o que ele protegia (um pacote publicado não importa tooling do repo) agora é a regra "ninguém importa um runner".
  - Nenhum arquivo de tooling repetido: um teste falha quando dois arquivos sob `packages/*/**/test/**` têm o mesmo conteúdo (prova a entrega da onda 2).
- **`bunfig.toml [lint]` gerado (decidido: gerado, não copiado):**
  - `ignorePatterns` e `[lint.rules]` (`no-explicit-any` desligada, `bunfig.toml:25-31`) continuam escritos à mão; os `[[lint.overrides]]` (`bunfig.toml:33-111`) passam a ser gerados.
  - Regra de geração (proposed): um override por workspace, `files = ["<dir>/**"]`, com `no-restricted-imports` que proíbe, para cada outro workspace, o nome npm e `<nome>/**` que o workspace não declara em `dependencies`, `peerDependencies` nem `devDependencies`, mais cada item de `tc96.forbidden` e `<item>/**`; mais um override `packages/**` que proíbe todo runner. Cada override repete o padrão de runner, porque um override posterior substitui o `no-restricted-imports` do anterior (comentário de `bunfig.toml:22-23`).
  - A região gerada fica entre as linhas `# BEGIN generated by @tc96/boundaries (--write-lint)` e `# END generated` (proposed). A mensagem de cada padrão cita a ADR-0006 e o motivo, no texto de hoje (`... (FSD-IMP-01, ADR-0003)`) trocado pela ADR-0006 (proposed; o teste de hoje exige `ADR-000[35]` na mensagem, `scripts/boundaries.test.ts:237`).
  - O comentário de `bunfig.toml:21-23` ("Keep in sync with AUTH_FAMILY_BOUNDARIES") é reescrito para dizer que a região é gerada.
- **Invariants:**
  - nenhum `src/**` viola a matriz 3.1 e todo import de pacote está declarado (invariante 2);
  - nenhum `src/**` importa pacote de outra família, e a fachada re-exporta só pacotes sdk das famílias de `facade` (invariante 7);
  - nenhuma entrada usa API proibida para a sua plataforma (invariante 3; o check de B9 é o mesmo que `checkEntries` roda por entrada, ver item 3);
  - `bunfig.toml [lint]` é igual ao que o runner gera (invariante 5);
  - o runner não depende de nenhum outro runner (matriz).
- **Errors:** cada violação é uma linha `<arquivo relativo à raiz, com />: <especificador> (<o que a regra diz>)` (proposed, o formato do teste de hoje: `packages/auth/forms/src/deep/x.tsx: @tc96/ui/button (forms never imports @tc96/ui)`); o teste falha com a lista, que deve ser `[]`. `--write-lint` com um manifesto inválido sai com código 1 sem escrever.
- **Testes:** os de hoje, adaptados ao manifesto: o teste do repositório real (com as asserções de que arquivos conhecidos foram varridos: `packages/auth/schemas/src/tables/index.ts`, `…/hooks/src/use-sign-in-form.ts`, `…/forms/src/sign-in-form.tsx`, e que nenhum caminho com `/drizzle/` ou `/dist/` entrou); o teste de fixtures (um fixture por regra B1 a B11, incluindo os três que a onda 1 nomeia: um import client → sdk, um import não declarado e um `node:*` numa entrada `browser`); o do `[lint]` (B13); o de Vite+ com o teste "o check acha vite e vite-plus em todo campo" (`scripts/boundaries.test.ts:279-303`).

#### 3. `@tc96/package-checks` (`packages/tooling/package-checks`, kit, onda 2)

- **Shape:** `@tc96/package-checks`, privado, `tc96` `{ family: null, kind: 'kit' }`; exporta `checkPackedTarball(spec)` e `checkEntries(spec)`, chamadas de `test/pack.test.ts` e `test/entries.test.ts` de cada pacote. Cada função registra o `describe` e os `test` (`bun:test`) com os mesmos nomes de hoje (proposed). A spec é lida em sua maior parte de `package.json` e do manifesto `tc96`; só entra na spec literal o que o manifesto não sabe.
  ```ts
  type PackSpec = {
    root: string // the package directory (`join(import.meta.dir, '..')`)
    peers?: Record<string, string> // the peers the packed manifest must declare; omitted = none (as `actions` today)
    jsx?: boolean // the source has JSX (`forms`): dist/ calls react/jsx-runtime and never jsxDEV
  }

  type Matcher = (specifier: string) => boolean
  type EntrySpec = {
    source?: string // default: '.' → src/index.ts, './x' → src/x/index.ts
    values?: Matcher // non-relative specifiers a value import may use (default: none)
    types?: Matcher // non-relative specifiers an `import type` may use (default: none)
    publicApi: readonly string[] // runtime exports of the entry, as the README documents them
    bundled: readonly string[] // bare specifiers the built bundle imports (`[]` for `actions`)
  }
  type EntriesSpec = { root: string; entries: Record<string /* exports entry */, EntrySpec> }

  export function checkPackedTarball(spec: PackSpec): void
  export function checkEntries(spec: EntriesSpec): void
  ```
  As formas de `PackSpec`, `EntrySpec` e `EntriesSpec` são derivadas das asserções que hoje existem (proposed); a entrada só dá os nomes das duas funções.
  `PackSpec` leva `dependencies` (os nomes das dependências de runtime, `[]` para nenhuma) e `exports` (o mapa esperado, com os caminhos de `types` e `default`) como literais, comparados com o manifesto empacotado e não com o `package.json` do pacote (revisão da onda 2, 2026-11-14).
- **Derivado de `package.json` e do manifesto:** `name`, `version`, o `exports` esperado (cada entrada com `types` e `default`), o número de bundles, as dependências esperadas (cada `workspace:*` resolvido para a versão do `package.json` do irmão), o alvo do build por entrada (tabela de plataformas) e o diretório do irmão. Constantes: `files` igual a `['dist', 'README.md']` e `sideEffects` igual a `false`.
- **Asserções de `checkPackedTarball`, mantidas** (de `packages/auth/actions/test/pack.test.ts` e do que `AGENTS.md:34` diz dos demais):
  1. o tarball tem `package/package.json`, `package/README.md` e `package/dist/**`, e nada fora disso;
  2. o tarball tem todo arquivo do `dist/` construído, nem mais nem menos;
  3. o manifesto empacotado mantém `name`, `version` (igual à do fonte), `exports`, `files` e `sideEffects`;
  4. sem `peers` na spec, o manifesto empacotado não tem `peerDependencies`; com `peers`, são exatamente esses;
  5. `dependencies` empacotado é o esperado, com cada `workspace:*` escrito como a versão do irmão, e nenhum protocolo `workspace:` ou `catalog:` chega ao registro em `dependencies`, `devDependencies`, `peerDependencies` nem `optionalDependencies`;
  6. cada entrada de `exports` entrega o `types` e o `default` no tarball;
  7. nenhum bundle do `dist/` tem import relativo, e o número de bundles `.js` é o das entradas de `exports`;
  8. o teste de que a checagem de import relativo acha o que proíbe (o texto de cinco linhas que devolve `['./a', '../b', './c']`);
  9. `jsx: true` exige `react/jsx-runtime` e a ausência de `jsxDEV` no `dist/` (o `pack.test.ts` do `forms`, `AGENTS.md:10`);
  10. o setup: `dist/` apagado e reconstruído por `bun run build`, `bun pm pack --destination .test-output/pack-* --quiet`, extração com `tar`, limpeza no `afterAll`, tempo limite de 60 s, e o aviso de que os pack tests da família nunca rodam com `--parallel` (cada um reconstrói o `dist/` que os irmãos resolvem).
- **Asserção nova de `checkPackedTarball`:** nenhum pacote do repositório de `tc96.kind` `kit` ou `runner` aparece em `dependencies` nem `peerDependencies` do manifesto empacotado (invariante 4).
- **Asserções de `checkEntries`, mantidas** (de `packages/auth/actions/test/entries.test.ts`):
  1. o `src` da entrada importa seus próprios arquivos por caminho relativo e, de fora, só o que `values` e `types` aceitam (em `actions`: `better-auth`, `better-auth/*` e `@tc96/core-auth-schemas/validators`, os três só como `import type`); nada de React, de outro pacote da família ou de qualquer outro;
  2. a leitura é a do texto do fonte (`import`, `export … from`, `import '…'`, `import('…')`, tipo incluso), sobre `**/*.{ts,tsx,mts,cts,js,mjs}` de `src`;
  3. o teste de que a checagem recusa o que a regra proíbe (as nove recusas do teste de `actions`, de `@tc96/core-auth-schemas/validators` como valor a `zod` dinâmico);
  4. o bundle: a entrada construída com `Bun.build` (`format: 'esm'`, `packages: 'external'`, em `.test-output/entries-*`) exporta exatamente `publicApi`, as mesmas chaves do fonte, nenhum valor `undefined`, e importa só `bundled`;
  5. a lista pública fixa por entrada: um export novo entra na lista de propósito ou o teste falha.
- **Asserções novas de `checkEntries`:** (a) o alvo do `Bun.build` de cada entrada é o da sua plataforma (tabela de B9), e o `scripts.build` do `package.json` usa o mesmo `--target` para a entrada (proposed: substitui o comentário "Mirrors package.json#scripts.build: change both together", `entries.test.ts:130`); (b) nenhum fonte da entrada usa API proibida para a plataforma dela (invariante 3), com a mesma função de B9.
- **Invariants:**
  - cada pack test e cada entries test dos 7 (6 mais o da fachada, decisão 10) pacotes publicados é uma chamada de uma função com uma spec curta; nenhum deles repete a lógica;
  - os testes de autochecagem (item 8 do pack e o 3 do entries) continuam registrados por cada chamada (proposed), para que a contagem de testes não caia com a deduplicação (AC-8);
  - o kit lê o manifesto e o scan de import pelo código compartilhado de `@tc96/package-checks` (decisão 1).
- **Errors:** uma asserção quebrada falha o `bun test` do pacote com o mesmo texto de hoje (`<comando> exited with <código>` quando `bun run build` ou `bun pm pack` falha, com a saída anexa).

#### 4. `@tc96/test-kit` e `@tc96/core-auth-testing` (onda 2)

- **Shape de `@tc96/test-kit`** (`packages/tooling/test-kit`, privado, `tc96` `{ family: null, kind: 'kit' }`):
  - `createPgliteDb`: o `createTestDb` dos três `test/db.ts` idênticos (`packages/auth/config/test/db.ts:7-11`), generalizado porque o caminho das migrations e o schema deixam de ser do pacote:
    ```ts
    export async function createPgliteDb<TSchema extends Record<string, unknown>>(options: {
      schema: TSchema
      migrationsFolder: string
    }) // → drizzle({ client: new PGlite(), schema, casing: 'snake_case' }) after migrate(db, { migrationsFolder })
    ```
    A assinatura é derivada (proposed); o que a entrada decide é o nome e a origem. `casing: 'snake_case'` e o PGlite em memória (sem Postgres nem Docker, `AGENTS.md:33`) vêm do arquivo de hoje.
  - Registro do happy-dom: o `test/dom.ts` dos dois pacotes (`packages/auth/hooks/test/dom.ts:3-5`), `GlobalRegistrator.register()`, usado como `[test] preload` (BUN-TEST-07: um arquivo de teste nunca registra o DOM). Setup do Testing Library: o `test/testing-library.ts` dos dois pacotes, movido sem mudar o comportamento (o arquivo não foi lido para esta spec).
  - Entradas do `exports` do kit: `./pglite`, `./happy-dom`, `./testing-library` (proposed).
  - Dependências: `@electric-sql/pglite`, `drizzle-orm`, `@happy-dom/global-registrator`, `happy-dom` e `@testing-library/*` passam dos pacotes para o kit, com as versões do `catalog` da raiz (`package.json:30`, `:38-42`); `react` e `@types/react` continuam nos pacotes que renderizam (proposed).
- **Shape de `@tc96/core-auth-testing`** (`packages/auth/testing`, privado, `tc96` `{ family: 'auth', kind: 'kit' }`): a fixture compartilhada `test/drizzle/0000_fixture.sql` e `test/schema.ts`, hoje idênticos em `config` e `api` (a fixture, em `schemas` também). `config` e `api` os usam por `devDependencies`. `schemas` continua dono e gerador da fixture: o script que a gera escreve no diretório deste pacote (proposed).
- **Mudanças nos pacotes:** somem `test/db.ts` (×3), `test/dom.ts` (×2), `test/testing-library.ts` (×2), `test/schema.ts` (×2) e `test/drizzle/0000_fixture.sql` (×3, ficando a única cópia no kit). Os pacotes `hooks` e `forms` mantêm o `bunfig.toml` próprio com `[test] preload`, que agora aponta para o módulo do kit (ver as decisões do planejador, no fim); os pacotes sem DOM continuam sem preload e sem `happy-dom` (invariante herdada da CORE-03, item 5).
- **Invariants:**
  - nenhum arquivo de tooling se repete entre pacotes (o teste de arquivos repetidos de `@tc96/boundaries`, item 2);
  - nenhum kit está em `dependencies` nem `peerDependencies` de um pacote publicado (o pack test prova, item 3);
  - os kits só são importados por `test/**` dos publicados, declarados em `devDependencies`;
  - o conjunto de testes depois da migração tem contagem igual ou maior que antes (AC-8).
- **Errors:** um kit em `dependencies` de um publicado falha o pack test e B7. Um `createPgliteDb` sem `migrationsFolder` válido propaga o erro do `migrate` do Drizzle (o erro de hoje).

#### 5. `@tc96/release` e `@tc96/consumer-check` (onda 3)

- **Shape de `@tc96/release`** (`packages/tooling/release`, privado, `tc96` `{ family: null, kind: 'runner' }`): move `scripts/release.ts` e `scripts/release.test.ts`; `scripts/auth-family.ts` vira um registro derivado do manifesto.
  - **Registro de uma família `F`:** os membros são os workspaces não privados com `tc96.family === F`, mais a fachada cujo `tc96.facade` contém `F`. A ordem de publicação é a ordem topológica de `dependencies` entre os membros, com a fachada por último. O registro não lista nada à mão; um pacote de família fictícia entra sem editar o runner.
  - **Tag:** `core-<família>-vX.Y.Z` (`core-auth-v0.1.0` para a auth), no lugar de `TAG_PREFIX = 'core-auth-v'` (`scripts/auth-family.ts:38`).
  - **CLI:**
    - `bun packages/tooling/release --list <família>` imprime um membro por linha, na ordem de publicação, `<name>\t<dir>\t<npm name>` (o que o `publish.yml` lê hoje de `bun scripts/auth-family.ts`, `scripts/auth-family.ts:69-71`), e mais nada;
    - `bun packages/tooling/release --verify-tag <tag>` é o check que o `publish.yml` roda antes de publicar;
    - o modo release (hoje `bun scripts/release.ts [--dry-run]`) e a forma de a família entrar nele não estão definidos (ver as decisões do planejador, no fim).
  - **Derivações (proposed):** `<name>` é o basename do diretório (`schemas`, …, `core-server`); `<dir>` é relativo à raiz; a família de uma tag sai de casar `core-<família>-v` com as famílias dos manifestos, e o resto é a versão; a ordem topológica empata pela ordem dos kinds (`core`, `sdk`, `client`) e depois pelo nível de dependência, o que reproduz `schemas, config, api, actions, hooks, forms` (ver as decisões do planejador, no fim); o `ReleaseRunner.packageDirs` de `scripts/release.ts:36` vira a leitura dos manifestos dos workspaces, por `readText`, para continuar testável sem git, gh, npm nem rede.
  - **Mantido de `scripts/release.ts`** (a lógica de cada função se preserva, parametrizada pela família): `parseArgs` recusa o que não for exatamente `--dry-run` ou `--verify-tag <tag>` (um `--dryrun` nunca cria a release; `:54-61`); `familyVersion` recusa versões diferentes entre os membros, versão que não é SemVer e prerelease (`:87-109`); `checkLockfile` lê `bun.lock` como JSONC e exige a versão em `workspaces[<dir>]` de cada membro, fachada inclusa (`:117-133`); `isOnNpm` e `isReleaseOnGitHub` (`:136-151`); `releaseCommand` fixa a release no SHA que passou nos checks (`:154-165`); `release` exige a branch `main`, árvore limpa, `main` igual a `origin/main`, tag e GitHub release ainda inexistentes e nenhum membro já no npm (`:168-195`); `verifyTag` (`:198-208`); `systemRunner` (`:210-236`); `isVersion`, `isPrerelease` e `tagForVersion`/`versionFromTag` (`scripts/auth-family.ts:49-65`).
  - **Muda por causa da derivação (proposed):** `checkFamilyOnDisk` (`:74-84`: a lista de `AUTH_PACKAGES` contra o disco) some, porque o registro não pode divergir do disco; o teste correspondente passa a provar que todo pacote `private` fica fora do registro. A checagem de que o `package.json` se chama o nome esperado (`:92-93`) some, porque o nome sai do próprio manifesto.
- **`packages/tooling/consumer-check`** (`@tc96/consumer-check`, privado, `tc96` `{ family: null, kind: 'runner' }`): criado sem código, como a casa da CORE-02: só `package.json` e um `README.md` de uma linha, sem `src/` (proposed; uma pasta vazia seria o que `FSD-LAYER-01` evita).
- **Raiz:** `scripts/` removido (com `scripts/tsconfig.json`); `workspaces` da raiz passa a listar `packages/config`, `packages/auth/*`, `packages/core-server` e `packages/tooling/*` (proposed); `test:scripts` (`bun test --isolate ./scripts`, `package.json:14`) vira `test:tooling`; sai o `&& tsc -p scripts --noEmit` de `typecheck` (`:12`), porque cada workspace de tooling tem o seu `typecheck` (proposed); os filtros de `build` (`:11`) e `pack:check` (`:15`) trocam `'@tc96/core'` por `'@tc96/core-server'`; `check` (`:19`) troca `test:scripts` por `test:tooling`; `release` (`:20`) aponta para o runner novo. `publish.yml` e `release-check.yml` passam a ler o runner (entrega da onda 3).
- **Invariants:**
  - a ordem de publicação da `auth` é `schemas, config, api, actions, hooks, forms`, depois `@tc96/core-server` (invariante 6);
  - todo pacote `private` está fora do registro de release (invariante 4);
  - os membros de uma família sobem na mesma versão (lockstep) e `bun.lock` a carrega, como hoje;
  - nenhum runner importa outro runner.
- **Errors:** as recusas de hoje se mantêm com `ReleaseRefused` e o mesmo texto onde a lógica não muda; as novas (proposed): família sem membro (no lugar de "AUTH_PACKAGES is empty"), tag que não é `core-<família>-vX.Y.Z` de uma família dos manifestos, `--list` de uma família desconhecida (sai com código 1 e lista as conhecidas).
- **Testes:** os de `scripts/release.test.ts`, movidos (decisão 9), mais: `--list auth` na ordem de hoje; `--verify-tag core-auth-v0.1.0` passa; um pacote de família fictícia entra no registro sem editar o runner; um pacote `private` fica fora do registro.

#### 6. Corte servidor/cliente e nomes públicos (onda 4)

- **Shape:**
  - **Renome (ADR-0005):** `packages/core` → `packages/core-server`; `@tc96/core` → `@tc96/core-server`. Muda o `name`, o `repository.directory` (`packages/core/package.json:2`, `:10`), os filtros da raiz, os imports no worktree `core-umbrella-adoption` do tc96-mono, o `bunfig.toml [lint]` (regenerado) e os textos de `AGENTS.md`. O `package.json` ganha o manifesto da fachada do item 1. Os testes de `packages/core/test/` (`entries.test.ts`, `umbrella.test.ts`, `pack.test.ts`) vão com o diretório. Continua sendo só `src/index.ts` com `export *` de `config` e `api`, publicado em lockstep com a família (tag `core-auth-vX.Y.Z`).
  - **`@tc96/core-auth-actions` com duas entradas:**

    | Entrada | Plataforma | Exporta |
    | --- | --- | --- |
    | `.` | `browser` | `AUTH_ERROR_MESSAGES`, `EMAIL_TAKEN_CODE`, `authErrorMessage`, `authFeedback`, `loginUrl`, `redirectTo`, `signInWithEmail`, `signOut`, `signOutThroughProxy`, `signUpWithEmail` |
    | `./server` | `server` | `fetchSessionUser`, `loginUrl`, `proxyAuthRequest` |

    A lista de `.` é a `publicApi` de hoje (`packages/auth/actions/test/entries.test.ts:102-115`) sem `fetchSessionUser` e `proxyAuthRequest`. `loginUrl` fica nas duas como cópia no bundle de cada entrada, sem identidade de runtime (decisão 5). `signOutThroughProxy` fica em `.` porque usa `fetch` relativo do navegador (`ARCHITECTURE.md`, F1). A forma das assinaturas (`proxyAuthRequest`, `fetchSessionUser`, `loginUrl`) não muda e é a da CORE-03, item 2.
  - **`exports` de `actions` (proposed):** `"./server": { "types": "./dist/server.d.ts", "default": "./dist/server.js" }` ao lado de `"."` (`packages/auth/actions/package.json:20-25`); o fonte em `src/server.ts` (decisão 5) (`FSD-API-01`: um barrel por entrada), com o `loginUrl` compartilhado entre os dois barrels. O layout do `dist/` de uma segunda entrada deve seguir o de `schemas` (`./tables`, `./validators`), que não foi lido (ver as decisões do planejador, no fim).
  - **Alvos de build:** `--target browser` para `actions` `.`, `hooks` e `forms`; `--target node` para `actions` `./server`, `config`, `api` e `core-server`. O script `build` de `actions` tem um `bun build` por entrada (proposed). O alvo de `schemas` não está no pedido (ver as decisões do planejador, no fim). `forms` continua com `NODE_ENV=production` (`AGENTS.md:10`).
  - **Documentos:** o `README.md` de `actions` e a spec da CORE-03 passam a descrever as duas entradas (a CORE-03 diz `exports` `"."` e "nenhum peer" no item 2, cita `scripts/boundaries.test.ts` no item 1 e no AC-4 e lista `proxyAuthRequest`/`fetchSessionUser` em `actions`: `.specs/features/CORE-03-auth-client/spec.md:66`, `:80`, `:85`, `:254`, `:257`).
- **Invariants:**
  - cada entrada roda em uma plataforma só, e o manifesto a declara (invariantes 1 e 3);
  - o `entries.test.ts` de `actions` fixa as duas listas de exports;
  - o `entries.test.ts` e o `pack.test.ts` de `actions` valem para as duas entradas: nenhum bundle com import relativo, o número de bundles é o de entradas, cada entrada entrega `types` e `default`;
  - a fachada re-exporta só o sdk da família auth e nenhum membro a importa (ciclo);
  - nenhum consumidor quebra: nada foi publicado, o tc96-mono (branch `feat/core-auth-web`) usa só `redirectTo` de `actions`, e a T22 espera o fim desta onda.
- **Errors:** uma entrada `browser` que importa `node:*` ou `bun`, ou uma `server` que usa `window`, `document` ou React, falha B9 e o `checkEntries`; uma entrada de `exports` sem plataforma falha B1. Se os tarballs novos quebrarem o tc96-mono, a falha é desta onda (ver AC-10).

#### 7. Guia para agents (onda 5)

- **Shape:**
  - `AGENTS.md` ganha a seção "Kinds e onde vai um código novo" com a árvore 3.5, na ordem decidida:
    1. É página, layout, shell ou componente visual? → não é tc96-core: vai para o tc96-ui ou para o consumidor.
    2. Roda como processo próprio no CI ou na máquina do dev, e nunca no app do consumidor? → **runner** em `packages/tooling/<nome>`.
    3. Só configura, testa ou empacota, e nunca é publicado? → **kit**: em `packages/config` se for estático, em `packages/tooling/<nome>` se for genérico, em `packages/<família>/testing` se for da família.
    4. É contrato do domínio sem I/O (tabela, validador, tipo de erro) e os dois lados da api o usam? → **core** da família, numa entrada por segmento.
    5. Roda dentro do processo da api do consumidor (Better Auth, Elysia, `db`)? → **sdk** da família, e entra na fachada `@tc96/core-server` só se for da família auth.
    6. Fala com a api por HTTP? → **client** da família. No navegador vai na entrada `.`, no servidor de um app na entrada `./server`. React fica em `hooks` (estado) ou `forms` (UI injetada).
    7. Só um pacote usa? → fica nele. Sobe para core ou para um kit quando um segundo consumidor aparece (`FSD-PLACE-01`).
  - `AGENTS.md` traz o layout novo (`ARCHITECTURE.md` 3.3): o `Layout` e o parágrafo da família deixam de citar `packages/core`, `@tc96/core`, `scripts/`, `AUTH_FAMILY_BOUNDARIES`, `test:scripts` e `test/dom.ts` por pacote, e passam a citar o manifesto, `packages/tooling/*`, `@tc96/core-server`, `test:tooling` e `bun packages/tooling/boundaries --write-lint` (as linhas de hoje: `AGENTS.md:3`, `:6-7`, `:9-10`, `:17`, `:22`, `:27-28`, `:32`, `:34-35`, `:46`) (proposed: a lista de trechos a trocar é derivada).
  - `README.md` ganha o layout alvo da seção 3.3.
  - `.specs/ROADMAP.md`, fase 3, ganha o kind de cada pacote novo: `database` (core `./tables` e sdk `createDb`/`withOrganization`), `env` (core com os shapes e sdk `createEnv`), `http` (sdk), `observability` (sdk).
- **Invariants:** o `AGENTS.md` não cita nenhum caminho nem comando que deixou de existir; um agent que só leia o `AGENTS.md` coloca um código de exemplo de cada kind no lugar certo.
- **Errors:** não há erro de consumidor; a falha é o teste de mesa da revisão (ver AC-11).

### Critérios de aceitação

Cada onda é um PR empilhado sobre o anterior, passa por `bun run check` verde e por revisão antes da seguinte; a ordem é 1 → 2 → 3 → 4 → 5, porque os kits leem o manifesto, o release lê o mesmo registro e o corte da onda 4 usa o probe de plataforma da onda 1 e os checks da onda 2 (`ARCHITECTURE.md`, seção 4).

- AC-1 (manifesto; invariante 1): o teste de `@tc96/boundaries` falha para um workspace sem `tc96.kind`, para um publicado sem `tc96.family` nem `tc96.facade`, e para um publicado com uma entrada de `exports` sem `tc96.platform` (e o inverso); com os manifestos reais, passa. Prova por fixture.
- AC-2 (matriz e declarações; invariante 2; onda 1): um import client → sdk, um import de pacote não declarado e um `node:*` numa entrada `browser` fazem o teste de `@tc96/boundaries` falhar (provado por fixture, junto com sdk → client, kit em `src/**` de um publicado, import de runner e ciclo); o grafo real é acíclico e passa. `AUTH_FAMILY_BOUNDARIES` e `scripts/boundaries.test.ts` não existem mais.
- AC-3 (plataforma; invariante 3): nenhuma entrada usa API proibida para a sua plataforma (tabela de B9), provado por `checkEntries` em cada pacote e pelo runner; o `entries.test.ts` de `actions` fixa as listas de `.` (10 valores) e `./server` (3 valores); o probe de plataforma fica verde.
- AC-4 (kits e runners fora do npm; invariante 4): o `checkPackedTarball` de cada publicado prova que nenhum kit nem runner está em `dependencies` nem `peerDependencies` do manifesto empacotado, e o runner de release prova que todo pacote `private` está fora do registro.
- AC-5 (`[lint]` gerado; invariante 5): `bunfig.toml [lint]` é igual ao que `bun packages/tooling/boundaries --write-lint` escreve; o teste falha com um `bunfig.toml` editado à mão.
- AC-6 (ordem de publicação; invariante 6; onda 3): `bun packages/tooling/release --list auth` imprime `schemas`, `config`, `api`, `actions`, `hooks`, `forms` e `core-server`, nessa ordem, no formato `<name>\t<dir>\t<npm name>`; `--verify-tag core-auth-v0.1.0` passa; um pacote de família fictícia entra no registro sem editar o runner (teste).
- AC-7 (famílias e fachada; invariante 7): nenhum `src/**` importa pacote de outra família, e a fachada `@tc96/core-server` re-exporta só pacotes sdk das famílias de `facade` (provado por fixture e pelo repositório real).
- AC-8 (kits; onda 2): nenhum arquivo de tooling está repetido entre pacotes (`db.ts`, `dom.ts`, `testing-library.ts`, `schema.ts`, a fixture SQL e a lógica de pack e entries); os pack e entries tests são chamadas de `checkPackedTarball` e `checkEntries` com specs curtas, e mantêm todas as asserções da seção 3; a contagem de testes do repositório é igual ou maior que antes (a base está nas lacunas).
- AC-9 (runners; onda 3): `scripts/` não existe; `packages/tooling/consumer-check` existe sem código; o `publish.yml` e o `release-check.yml` leem `@tc96/release`; `test:tooling` roda os testes do tooling e substitui `test:scripts`; `bun run check` verde.
- AC-10 (corte servidor/cliente; onda 4): `@tc96/core-server` em `packages/core-server` substitui `@tc96/core` em todos os `package.json`, filtros, testes, `bunfig.toml` e textos; `actions` exporta `.` e `./server` com as listas do item 6 e a mesma `loginUrl`; as entradas compilam com os alvos do item 6; o pack test de `actions` cobre as duas entradas; o tc96-mono (branch `feat/core-auth-web`) passa com os tarballs novos; `bun run check` verde.
- AC-11 (guia para agents; onda 5): o `AGENTS.md` tem a seção "Kinds e onde vai um código novo" com os sete passos e o layout novo, sem caminho nem comando removido; o `README.md` tem o layout; o `ROADMAP.md` fase 3 traz o kind de cada pacote novo; um agent novo, só com o `AGENTS.md`, coloca um código de exemplo de cada kind no lugar certo (teste de mesa na revisão).
- AC-12 (checks de hoje mantidos): o teste de `@tc96/boundaries` ainda recusa `@tc96/ui`, `@base-ui/react` e `lucide-react` em `forms` (por `tc96.forbidden`), ainda recusa `vite` e `vite-plus` em todo campo da raiz e `vite.config.*`, e cada asserção das listas do item 3 existe nos pack e entries tests.
- AC-13 (nada publicado): nenhuma release `core-auth-vX.Y.Z` é criada por esta feature; as ondas 1 a 4 entram antes da T22.

### O que já existe

Caminhos relativos à raiz do tc96-core.

- Workspaces e scripts da raiz: `workspaces` = `packages/config`, `packages/auth/*`, `packages/core`; scripts `build`, `typecheck` (com `tsc -p scripts --noEmit`), `test`, `test:scripts`, `pack:check`, `release:check`, `format`, `format:check`, `check`, `release` (`bun scripts/release.ts`); o `catalog` já tem `happy-dom`, `@happy-dom/global-registrator`, `@testing-library/dom`, `@testing-library/react`, `@testing-library/user-event` e `@electric-sql/pglite` — `package.json:5-9`, `:10-20`, `:22-43`
- `bunfig.toml`: `linker = "hoisted"`; `[fmt]` sem `.md`, `.json` nem `.yml`; `[lint]` com `ignorePatterns`, `[lint.rules]` e oito `[[lint.overrides]]` (`packages/**`, `schemas`, `config`, `api`, `actions`, `hooks`, `forms`, `core`), cada um repetindo o padrão `**/scripts/**`; nenhum `[test]` na raiz — `bunfig.toml:5`, `:9-14`, `:24-31`, `:33-111`; a regra "mantenha em sincronia com `AUTH_FAMILY_BOUNDARIES`" — `bunfig.toml:21-23`
- `scripts/auth-family.ts`: `AUTH_PACKAGES = ['schemas', 'config', 'api', 'actions', 'hooks', 'forms', 'core']`; `UMBRELLA = 'core'`; `AUTH_FAMILY_BOUNDARIES` (`forms` com `forbidden` `@tc96/ui`, `@base-ui/react`, `lucide-react`; `core` importa `config` e `api`); `TAG_PREFIX = 'core-auth-v'`; `authPackageDir` e `authPackageName` com o caso do guarda-chuva; `isVersion`, `isPrerelease`, `tagForVersion`, `versionFromTag`; o bloco `import.meta.main` imprime `<name>\t<dir>\t<npm name>` — `scripts/auth-family.ts:8`, `:13`, `:23-34`, `:38`, `:43`, `:46`, `:49-65`, `:69-71`
- `scripts/boundaries.test.ts`: regex `STATEMENT` e `BARE`; `SKIPPED`; `violationsIn`; busca de `packages/**/src/**` e `test/**`; teste do repositório real; teste de fixtures com 13 violações esperadas; cobertura da família em disco e ordem de publicação depois dos imports; espelho de `[lint]` por membro; `toolchainLeftovers` para `vite` e `vite-plus` — `scripts/boundaries.test.ts:25`, `:33-34`, `:59-83`, `:85-93`, `:96-110`, `:113-169`, `:172-194`, `:205-240`, `:243-303`
- `scripts/release.ts`: `ReleaseRunner` (`run`, `readText`, `packageDirs`, `log`), `ReleaseRefused`, `parseArgs`, `checkFamilyOnDisk`, `familyVersion`, `checkLockfile`, `isOnNpm`, `isReleaseOnGitHub`, `releaseCommand`, `release`, `verifyTag`, `systemRunner`, o bloco `import.meta.main` — `scripts/release.ts:25-38`, `:40-42`, `:54-61`, `:74-84`, `:87-109`, `:117-133`, `:136-151`, `:154-165`, `:168-195`, `:198-208`, `:210-236`, `:238-248`
- `actions`: barrel com 11 arquivos por `export *`; `exports` só `.`; `build` com `--target node`; `dependencies` só `@tc96/core-auth-schemas`; `better-auth` só em `devDependencies` — `packages/auth/actions/src/index.ts:9-19`; `packages/auth/actions/package.json:20-25`, `:27`, `:32-40`
- `actions/test/pack.test.ts`: oito testes e o setup de build, pack e extração — `packages/auth/actions/test/pack.test.ts:43-141`; `actions/test/entries.test.ts`: dois testes de fonte e um de bundle, `publicApi` de 12 valores, `bundled = []` — `packages/auth/actions/test/entries.test.ts:52-96`, `:102-115`, `:119-163`
- `packages/auth/config/test/db.ts`: `createTestDb` com PGlite em memória, `casing: 'snake_case'` e `migrate` sobre `${import.meta.dir}/drizzle`; `TestDb` — `packages/auth/config/test/db.ts:1-13`; `packages/auth/hooks/test/dom.ts`: preload com `GlobalRegistrator.register()` — `packages/auth/hooks/test/dom.ts:1-5`
- `packages/core/package.json`: `@tc96/core`, `directory` `packages/core`, `build` com `--target node`, `dependencies` `config` e `api` — `packages/core/package.json:2`, `:10`, `:27`, `:32-35`
- `AGENTS.md`: a fachada citada como `@tc96/core` e ADR-0005; layout, `scripts/`, `test:scripts`, `bunfig [lint]`, `FSD-PLACE-01` — `AGENTS.md:3`, `:6-7`, `:9-10`, `:17`, `:22`, `:27-28`, `:32`, `:34-35`, `:46`
- Diagnóstico F1 a F7, a seção 3 (taxonomia) e o plano em ondas — `.specs/ARCHITECTURE.md` (seções 2, 3 e 4)

### Decisões de fronteira

- O kind responde a uma pergunta só: onde o código roda em relação à api do consumidor; os cinco kinds são `core`, `sdk`, `client`, `runner` e `kit` — o dono os aceitou em 2026-11-14 (seção 6, item 1).
- A família vai no caminho (`packages/<família>/`) e o kind no manifesto — a unidade de release é a família, e pastas por kind a espalhariam.
- O manifesto `tc96` é a única fonte de fronteiras, release e pack tests; `AUTH_PACKAGES` e `AUTH_FAMILY_BOUNDARIES` deixam de ser escritos à mão — duas fontes para uma regra já eram um defeito (F3), e com cinco famílias seriam dez.
- Nenhum `src/**` importa pacote de outra família; a composição acontece no consumidor, por injeção (ADR-0002); abrir uma aresta entre famílias pede uma ADR que mude a matriz — decidido pelo dono (seção 6, item 6), o default de `depConstraints` do Nx.
- A fachada `@tc96/core-server` re-exporta só o sdk da família auth e sai em lockstep com ela; as famílias da fase 3 são importadas direto; ampliar a fachada pede ADR e tag própria (seção 6, item 4).
- A fachada é renomeada para `@tc96/core-server` antes da primeira publicação, porque `@tc96/core` sugere o kernel do domínio e não o lado servidor (F5; seção 6, item 3).
- Os handlers de BFF ficam numa entrada `./server` de `actions`, não num pacote `@tc96/core-auth-bff`: nenhum consumidor os usa ainda e eles não têm peers próprios, que era o motivo de pacote separado na ADR-0003; o corte passa a ser por entrada, com a plataforma no manifesto.
- O tooling vive em `packages/tooling/*`, privado, como no tc96-mono e no lemind-mono, e `[lint]` é gerado pelo runner de fronteiras (seção 6, item 5).
- A T22 (`core-auth-v0.1.0`) espera as ondas 1 a 4 (seção 6, item 2); branch e PR ficam fora de escopo por enquanto (item 7).

### Alternativas pesadas

| Alternativa | Por que perdeu |
| --- | --- |
| Pastas por kind (`packages/core/*`, `packages/sdk/*`, `packages/clients/*`) | A unidade de release é a família (lockstep, tag `core-auth-v`), e uma família ficaria espalhada por três pastas. O kind vai no manifesto e a família no caminho |
| Pacote novo `@tc96/core-auth-bff` para os handlers | Nenhum consumidor usa os handlers ainda (F1) e não há peers próprios; uma entrada `./server` deixa a plataforma explícita sem um sétimo membro, e vira pacote quando o admin do lemind os adotar, se precisar de peers |
| `tooling/` na raiz, como no create-t3-turbo | O tc96-mono e o lemind-mono usam `packages/tooling/*`, e a fábrica fica com uma convenção só |
| Manter o mapa de fronteiras à mão e só copiá-lo para a fase 3 | Já são duas fontes (`auth-family.ts` e `bunfig.toml [lint]`), e com cinco famílias seriam dez |
| "sdk" para tudo o que é publicado, com subtipos sdk-server e sdk-client | Esconde o corte que importa (dentro ou fora do processo da api) num sufixo. O dono aceitou os cinco kinds |
| Fachada única para todas as famílias (`@tc96/core-server` re-exportando `database`, `env`, `http`) | Tiraria a fachada do lockstep de uma família e pediria uma tag e uma matriz de compatibilidade próprias; o padrão do mercado é importar cada pacote de escopo direto, e a fachada só cresce com ADR quando houver demanda |
| Core de uma família importando core de outra | Acopla os ciclos de release das famílias; a injeção no consumidor (ADR-0002) já resolve os casos conhecidos |

### Transversais

- **Segurança e privacidade:** o tooling é privado e nunca sai do repositório (invariante 4 prova que nenhum kit nem runner chega ao npm). O runner de release preserva todas as portas de hoje (branch `main`, árvore limpa, `main` igual a `origin/main`, tag, release e npm ainda inexistentes, prerelease recusada); a publicação com provenance não muda. A lógica endurecida de `proxyAuthRequest` (CORE-03) só muda de entrada, não de comportamento.
- **Migração e rollout:** nada foi publicado e o tc96-mono consome tarballs vendorizados em branches (F7), então nenhum consumidor quebra; os tarballs do worktree `core-umbrella-adoption` e da branch `feat/core-auth-web` são reconstruídos com os nomes novos na onda 4. Rollback de uma onda: reverter o PR dela (os PRs são empilhados e cada um passa por `bun run check` sozinho).
- **Manutenção:** uma família nova entra criando o workspace com o manifesto; não há lista a editar. O custo é um runner de fronteiras que varre `src/**` e `test/**` de todos os workspaces a cada `bun run test:tooling`, o mesmo trabalho do teste de hoje.
- **Experiência do dev e dos agents:** a mensagem de cada violação nomeia o arquivo, o especificador e a regra; a seção do `AGENTS.md` dá a árvore de decisão antes de o código existir.

### Decisões do planejador sobre as lacunas do redator (2026-11-14, Proposta)

O dono delega as escolhas técnicas ao planejador. Cada item vale como decidido até o dono responder em contrário.

1. **Código compartilhado entre runner e kit:** `@tc96/package-checks` é o único dono do leitor de manifestos, do scan de imports e do scan de plataforma (B9). `@tc96/boundaries` e `@tc96/release` o importam (runner → kit ✔).
2. **B6 com `family: null`:** B6 compara só duas famílias não nulas. Uma origem com `family: null` (kit, runner, fachada) é governada pela matriz e por B10.
3. **Declaração em workspace privado:** a regra "kit só em `devDependencies`" vale para pacote publicado (regra 1 do `ARCHITECTURE.md`). Um kit ou runner privado declara o que importa em `dependencies`. Um `import type` de uma `devDependency` conta como declarado (caso de `better-auth` em `actions`).
4. **Ciclo `schemas` ↔ `@tc96/core-auth-testing`:** os testes de `schemas` não importam o kit, e o script que gera a fixture só escreve no diretório do kit. B4 (aciclicidade) considera `dependencies` e `peerDependencies`.
5. **`loginUrl` nas duas entradas:** a identidade de runtime deixa de ser exigida. A entrada de servidor é `src/server.ts`, irmã de `src/index.ts`, e reexporta `./proxy-auth-request`, `./fetch-session-user` e `./login-url` sem `..`. Cada entrada tem o seu `bun build` (`dist/index.js` com `--target browser`, `dist/server.js` com `--target node`), então `loginUrl` vai como cópia nos dois bundles, com o mesmo código e a mesma assinatura. `proxyAuthRequest` e `fetchSessionUser` saem da entrada `.`. A regra de import relativo do `entries.test.ts` fica como está.
6. **CLI do release:** `bun packages/tooling/release <família> [--dry-run]`, com a família como primeiro argumento posicional. `--verify-tag <tag>` deduz a família da tag, e `--list <família>` imprime a lista. O script `release` da raiz passa a família.
7. **Desempate da ordem topológica:** primeiro pelo kind (`core`, `sdk`, `client`), depois pelo nível de dependência, com a fachada por último. Isso dá `schemas, config, api, actions, hooks, forms, core-server`.
8. **Workflows:** o backend-build lê `publish.yml`, `release-check.yml` e `check.yml` na onda 3. A coluna `<name>` de `--list` é o basename do diretório, e o formato `<name>\t<dir>\t<npm name>` não muda.
9. **Arquivos não lidos pelo redator:** `release.test.ts`, `testing-library.ts`, `schema.ts`, a fixture SQL e o `schemas` são movidos sem mudança de comportamento. O backend-build lê cada arquivo ao movê-lo.
10. **Base da contagem de testes:** antes da onda 2, o backend-build registra no `tasks.md` o total de `bun test` e de `test:scripts` contado no disco. A onda 2 não pode terminar com um total menor.
11. **Alvo de `schemas`:** `--target browser` (isomorphic), validado pelo pack test e pelo `db:generate` do tc96-mono na onda 4.
12. **`[test] preload` via kit:** o backend-build valida no Bun 1.4.4 se o preload alcança o kit pelo nome do pacote. Se não alcançar, usa um caminho relativo para `node_modules/@tc96/test-kit/…` e registra a escolha.
13. **Kits sem build:** um kit exporta o fonte TypeScript direto, sem `dist/`, porque só os testes do repositório o usam.
14. **Entrypoint dos runners:** cada runner declara o arquivo de entrada no próprio `package.json` (campo `bin`, ou um script), e a raiz o chama pelo caminho do arquivo, sem depender de `bun <diretório>`.
15. **`test:tooling` e `test`:** `test:tooling` roda só os workspaces de `packages/tooling/*`, e o `test` da raiz os exclui. O `check` roda os dois, sem sobreposição.
16. **Lista proibida:** o campo se chama `tc96.forbidden` (lista de pacotes que a origem nunca importa), por exemplo `["@tc96/ui", "@base-ui/react", "lucide-react"]` em `forms`.
17. **Língua do `AGENTS.md`:** título e corpo em inglês, como o resto do arquivo ("Kinds and where new code goes"). A versão pt-BR fica em `.specs/ARCHITECTURE.md`, seção 3.5.
18. **Imports a trocar no tc96-mono (Fato):** worktree `tc96-mono/.claude/worktrees/core-umbrella-adoption`, com quatro imports de `@tc96/core` em `apps/api/src` e um em `apps/api/test`. A branch `feat/core-auth-web` não usa `@tc96/core`.
19. **Termo "umbrella":** passa a ser "facade" no código e "fachada" nos textos. `test/umbrella.test.ts` vira `test/facade.test.ts`, e `UMBRELLA` sai junto com `scripts/auth-family.ts`.

### Fora deste arquivo

| Pertence a | O quê |
| --- | --- |
| a lista de tarefas (`doc-tasks`, `features/CORE-04-architecture/tasks.md`) | a ordem dos passos, os arquivos, os comandos de build, a divisão dos PRs por onda |
| as ADRs (`doc-adr`) | ADR-0005 (a fachada `@tc96/core-server`, só da família auth, em lockstep) e ADR-0006 (kinds, plataformas, manifesto, matriz, `packages/tooling`, `[lint]` gerado); as duas valem além desta feature |
| a CORE-02 | o conteúdo do consumer check que vive em `packages/tooling/consumer-check` |
| a CORE-03 | a spec do lado cliente da auth, que ganha as duas entradas de `actions` na onda 4 |
| o `ROADMAP.md` | a linha da CORE-04 na fase 1, a T22 esperando a onda 4 e as lacunas de nome (onda 0) |
| a onda 6 | a auditoria `monorepo-audit` comparada com o diagnóstico F1 a F7 |
