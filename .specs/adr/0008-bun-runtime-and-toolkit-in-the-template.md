# 0008. O template usa o Bun como runtime e toolkit; o Vite+ sai, e o Vite fica só como bundler interno de framework

- **Status:** Accepted (dono, na conversa de 2026-11-14)
- **Estendida por:** ADR-0009 (sem `bun lint`, as regras de hooks são cobertas por testes sob `<StrictMode>` na família auth).
- **Estendida por:** ADR-0010 (toda dependência de terceiros declarada por dois ou mais workspaces vem do `catalog` da raiz; substitui só a frase "the root `catalog` keeps only `vite`").
- **Date:** 2026-11-14
- **Origin:** `.specs/TEMPLATE.md`, seção 4, e a conversa do dono de 2026-11-14 ("altere vite por bun fmt test em tooling. foco é usar o bun como runtime & toolkit")
- **Supersedes:** none. Estende a ADR-0004 (o tc96-core já usa o tooling nativo do Bun) ao template, sem substituí-la.

## Context

O tc96-mono é o template que o projeto novo copia e passa a possuir (`.specs/TEMPLATE.md`, seção 2). A ADR-0004 tirou o Vite+ do tc96-core e pôs lá o tooling nativo do Bun. O template ainda roda com Vite+.

Fatos lidos em 2026-11-14:

- O `package.json` da raiz pina `packageManager` em `bun@1.4.4` e declara `vite` e `vite-plus` como `catalog:`. No `catalog`, `vite` aponta para `npm:@voidzero-dev/vite-plus-core@1.4.0` e `vite-plus` para `1.4.0`. Os scripts `lint` (`vp lint`), `format` (`vp check --fix`) e `check` (`bun run lint && vp check && ...`) passam pelo `vp`.
- O `vite.config.ts` da raiz importa `defineConfig` de `vite-plus` e concentra três coisas: o formato (`singleQuote`, `semi: false`, `printWidth: 120`), o lint com `typeAware` e a direção das importações do MONO-02 (`packages/` nunca importa `apps/`; `packages/infra` nunca importa `packages/core` nem `@tc96/core-server` ou `@tc96/core-auth-*`).
- `apps/admin` roda `vp dev` e `vp build`. O `vite.config.ts` dele importa `defineConfig` e `lazyPlugins` de `vite-plus`, junto com `nitro`, `tanstackStart`, `@vitejs/plugin-react` e `@tailwindcss/vite`.
- `apps/web` roda `astro dev` e `astro build`. O `package.json` não declara `vite` nem `vite-plus`, só `@tailwindcss/vite`.
- `apps/api` já roda sob o Bun: `dev` é `bun --watch src/index.ts` e `build` é `bun build src/index.ts --target bun --outdir dist`. A api não usa Vite.

Enquanto o Vite+ estiver na raiz, um projeto novo herda dois toolchains (`vp` para lint, formato e build; `bun` para o resto), e as regras de fronteira ficam escondidas num `vite.config.ts`. Tirar o Vite+ da raiz não é tirar o Vite: o admin (TanStack Start, com nitro) e a web (Astro) dependem do Vite para dev e build, e esta ADR não troca esses frameworks.

## Decision

We will make Bun the runtime and the toolkit of the template. Bun runs the api (`bun --watch`, `bun build --target bun`), the tests, the scripts, the seeds and the migrations. `bun fmt` formats the code (configured in `bunfig.toml [fmt]`), `bun test` runs the tests, `bun run --filter` runs the package tasks, `bun install` with `bun install` installs the dependencies (exact versions in each package.json; the root `catalog` keeps only `vite`), and `tsc --noEmit` per workspace checks the types (`bun run typecheck`). We will remove `vite-plus`, `vp lint`, `vp check`, the `vite` alias to `@voidzero-dev/vite-plus-core` in the `catalog` and the root `vite.config.ts`. The rules that matter become tests: the boundaries in `@tc96/boundaries` and `checkEntries`, both in `packages/tooling/*`, and a `bunfig.toml [lint]` generated with the family map, ready for the stable `bun lint`. We will keep the upstream `vite` only as the internal bundler of the admin (TanStack Start with nitro) and of the web (Astro), where it runs under Bun, called by the framework's own CLI or by `vite`.

**Axis that decided it:** operating cost

Par da ADR-0007 (`.specs/adr/0007-tc96-mono-as-kickoff-template.md`), escrita junto com esta.

## Alternatives

| Alternative | Why it was discarded |
| --- | --- |
| (a) manter o Vite+ no template | Contraria o foco do dono, o Bun como runtime e toolkit. O Vite+ traz um toolchain paralelo (`vp lint`, `vp check`, o plugin `vite-plus`) que a ADR-0004 já tirou do core. |
| (b) tirar o Vite de vez | Exige trocar o TanStack Start do admin e o Astro da web, o que está fora do escopo deste ADR. |
| (c) Biome ou oxlint sozinho como linter | É um linter de terceiros, contra o "Bun como toolkit". As regras que importam já viram testes (ADR-0004). |

Esperar o `bun lint` estável foi considerado e recusado pelo dono em 2026-11-14: o Vite+ sai agora, e as regras que importam já são testes.

## Consequences

- **Gains:** um toolchain só (Bun) para runtime, formato, testes, instalação, build da api e tarefas; as regras de fronteira viram testes visíveis, como no core (ADR-0004); o template e o core passam a ter o mesmo tooling.
- **Costs:**
  - aceito pelo dono: o `vp lint` (oxlint com regras type-aware) cobria qualidade de código geral além das fronteiras. Sem ele, ficam o `tsc` estrito, as regras como teste e o `bun lint` quando chegar ao estável;
  - (proposed) `bun fmt` não formata `.astro`, e a web tem esses arquivos. Eles ficam sem formatador até haver outra solução; a ADR-0004 mediu o mesmo limite no core, que não tinha `.astro`;
  - (proposed) formato e testes dependem da versão do Bun: `bun fmt` existe no 1.4.x (ADR-0004), então subir o Bun pode mudar a saída do formatador;
  - (proposed) o Vite deixa de vir pelo `catalog` do Vite+. A versão do `vite` que o admin e a web usam passa a ser pinada à parte, e uma atualização do Vite atinge os dois frameworks;
  - (proposed) o `vite.config.ts` do admin importa `defineConfig` e `lazyPlugins` de `vite-plus`; a migração troca esses imports pelo Vite original;
  - (proposed) as regras de fronteira só valem para um pacote que está no mapa do manifesto `tc96` (`family`, `kind`, `forbidden`). Um pacote novo fora do manifesto passa até alguém o declarar.
- **Verifiable invariants:**
  1. `bun fmt --check` passa no gate da CI. Tipo: static.
  2. A raiz não depende de `vite-plus`, não tem o alias `vite` para `@voidzero-dev/vite-plus-core` no `catalog`, e não existe `vite.config.ts` na raiz. Tipo: static, um teste do `@tc96/boundaries` que lê o `package.json` da raiz e confere o arquivo; rodado por `bun run test`.
  3. `vite` só entra em `apps/admin` e `apps/web`; a api não depende dele, e nenhum `package.json` depende de `vite-plus` ou `@voidzero-dev/vite-plus-core`. Tipo: static.
  4. A direção das importações do MONO-02 e a da família (`app → domain/sdk/client → contract/infra`) são provadas pelo `@tc96/boundaries` sobre os manifestos `tc96`: uma violação de cada regra faz o gate falhar. Tipo: unit, rodado por `bun run test`.
  5. O admin e a web constroem sob o Bun com o Vite original, e sobem com o comando de `start` do próprio app. Tipo: integration, pois precisa da saída do build.
  6. O `bunfig.toml [lint]` é igual ao que o `@tc96/boundaries` gera dos manifestos. Tipo: unit (o teste de lint do runner, trazido do tc96-core na TPL-01). O `bun lint` entra no `check` quando chegar a um Bun estável (Proposta do planejador, 2026-11-14).

## Open questions

## Lacunas fechadas pelo planejador (2026-11-14)

- A ADR-0007 existe e esta é o seu par.
- Esperar o `bun lint` estável foi recusado pelo dono.
- O teste do `[lint]` gerado vem do `@tc96/boundaries`; o `bun lint` entra no `check` quando chegar ao Bun estável.
