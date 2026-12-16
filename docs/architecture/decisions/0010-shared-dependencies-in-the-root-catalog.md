# 0010. Toda dependência de terceiros declarada por dois ou mais workspaces vem do `catalog` da raiz

- **Status:** Accepted (dono, 2026-11-14). Decidido pelo dono do repositório.
- **Date:** 2026-11-14
- **Origin:** regra enunciada pelo dono em 2026-11-14 ("toda dependência de terceiros declarada por dois ou mais workspaces vem do `catalog` da raiz"), refinada na revisão de 2026-11-14 com as regras BUN-PKG-06, 07, 08 e 12 e o comportamento medido no Bun 1.4.4
- **Supersedes:** none. Estende a ADR-0008 (Bun como runtime e toolkit) e substitui só a frase dela "the root `catalog` keeps only `vite`" (no texto da decisão; em `.specs/TEMPLATE.md`, seção 4, "o `catalog` da raiz guarda só o `vite`"). O resto da ADR-0008 continua valendo, inclusive as versões exatas.

## Context

A ADR-0008 decidiu versões exatas em cada `package.json` e um `catalog` na raiz só para o `vite`. Com essa regra, cada workspace pina sozinho a mesma biblioteca, e nada confere que as cópias concordam.

Fatos lidos em 2026-11-14, no `main` em `f9810e7`:

- Vinte dependências de terceiros eram declaradas por dois ou mais workspaces, nenhuma pelo `catalog`: `@base-ui/react`, `@electric-sql/pglite`, `@elysia/eden`, `@tailwindcss/vite`, `@tanstack/react-form`, `@testing-library/react`, `@testing-library/user-event`, `@types/bun`, `@types/react`, `@types/react-dom`, `better-auth`, `class-variance-authority`, `drizzle-orm`, `elysia`, `lucide-react`, `react`, `react-dom`, `tailwindcss`, `typescript` e `zod`.
- Duas já tinham divergido:
  - `typescript`: 18 workspaces em `7.0.2` e `apps/web` em `6.0.3`, sem motivo registrado (a versão vem do primeiro commit). O `bun.lock` guardava uma segunda cópia, `@tc96/web/typescript` em `6.0.3`;
  - `react` e `react-dom`: `19.3.1` nas dependências, `^19` como peer em `packages/tooling/test-kit` e `^19.0.0` como peer em `packages/ui`.
- O CI instala com `bun install --frozen-lockfile`, equivalente ao `bun ci` (BUN-PKG-02). O lockfile congelado impede um `bun.lock` desatualizado, mas não impede duas declarações diferentes da mesma biblioteca: as duas entram no lockfile e passam.
- Medido no Bun 1.4.4, num repositório de teste com `linker = "hoisted"`:
  - `catalog:` funciona em `dependencies`, `devDependencies` e `peerDependencies`, e o `bun.lock` registra o `catalog` e as referências `catalog:`. Na raiz deste repositório, `overrides.vite = "catalog:"` já funcionava;
  - `bun add zod --filter <workspace>`, com `zod` no `catalog`, escreve `"zod": "catalog:"` no workspace por conta própria;
  - `bun add tailwind-merge@3.6.0 --catalog`, rodado dentro de um workspace, escreve `3.6.0` no `catalog` da raiz e `catalog:` no workspace.
- Nada deste monorepo é publicado num registry: o template é copiado como fonte (ADR-0007).

## Decision

Vamos declarar pelo `catalog` da raiz toda dependência de terceiros que dois ou mais workspaces declaram. Cada workspace escreve `"<nome>": "catalog:"`, e a versão exata fica só no `catalog`.

- **Quem conta.** Uma dependência é compartilhada quando dois ou mais workspaces a declaram, em qualquer campo: `dependencies`, `devDependencies`, `optionalDependencies` ou `peerDependencies`. Uma dependência de um workspace só mantém a versão exata no próprio `package.json`. Ela vai para o `catalog` quando um segundo workspace a declara. Uma entrada usada por um workspace só pode continuar no `catalog` (por exemplo, depois que o segundo consumidor sai); uma entrada que nada usa sai do `catalog`.
- **Peers também.** O peer usa `catalog:` como os outros campos. Como nada é publicado, o peer declara compatibilidade só dentro do monorepo, e um range ao lado da versão exata é uma segunda versão que pode divergir, como `^19` e `^19.0.0` divergiram de `19.3.1`. Se uma família for extraída para um pacote publicado (`.specs/TEMPLATE.md`, seção 6), ela é publicada só por `bun publish` ou `bun pm pack`, que trocam `catalog:` pela versão do `catalog` (BUN-PKG-07). Publicar por qualquer outro caminho é proibido, porque deixaria um `catalog:` sem sentido fora do monorepo.
- **Um `catalog` só.** O `catalog` padrão fica no nível de cima do `package.json` da raiz, onde já está (`workspaces` é um array neste repositório). Não há `catalogs` (catálogos nomeados), `workspaces.catalog` nem referência `catalog:<nome>` até uma ADR introduzir um. Um `catalog`, `catalogs`, `overrides` ou `resolutions` num workspace é recusado, porque o Bun só os honra na raiz (BUN-PKG-08). A raiz não é um workspace e não declara dependências: nenhum `dependencies`, `devDependencies`, `peerDependencies` ou `optionalDependencies` no `package.json` da raiz (BUN-PKG-12), que fica com `catalog` e `overrides`.
- **Versões exatas.** Cada entrada do `catalog` é uma versão exata: sem `^`, `~`, range, tag, `workspace:` ou alias.
- **Uma cópia resolvida.** O `catalog` alinha o que se declara, não o que se resolve. Com `linker = "hoisted"`, uma dependência transitiva ainda pode trazer uma segunda versão de um pacote do `catalog`. Cada pacote do `catalog` resolve para uma versão só no `bun.lock`, a do `catalog`, e está nele: uma entrada que o `bun.lock` não resolve pede `bun install`, salvo quando só um peer opcional (`peerDependenciesMeta`) a usa, porque o Bun não instala um peer opcional. Quando o lockfile mostrar uma segunda versão, a correção é uma entrada em `overrides` na raiz com o valor `catalog:`, como o `vite`. Não se adiciona `overrides` para toda entrada de antemão; esta migração não precisou de nenhum.
- **O fluxo de trabalho:**
  - para adicionar a um workspace uma dependência que o `catalog` já lista, rode `bun add <dep> --filter <workspace>`: o Bun escreve `catalog:` sozinho;
  - quando um segundo workspace passa a usar uma dependência, mova-a para o `catalog`: `bun add <dep>@<versão exata> --catalog` dentro do workspace novo, que escreve a entrada no `catalog` e `catalog:` só nesse workspace, e troque a versão literal do primeiro workspace por `catalog:` (sem isso a B16 falha); ou edite o `catalog` da raiz e os dois manifestos à mão. Depois rode `bun install`;
  - para subir uma versão, edite só o `catalog` da raiz e rode `bun install`;
  - o `@types/bun` sobe junto com o `packageManager` (e o Bun dos Dockerfiles), porque descreve o runtime.
- **A migração.** As vinte dependências da lista acima entram no `catalog` nas versões que já estavam pinadas: `@base-ui/react` 1.8.0, `@electric-sql/pglite` 0.5.12, `@elysia/eden` 1.4.10, `@tailwindcss/vite` 4.3.3, `@tanstack/react-form` 1.33.5, `@testing-library/react` 16.3.3, `@testing-library/user-event` 14.6.8, `@types/bun` 1.4.4, `@types/react` 19.3.0, `@types/react-dom` 19.3.0, `better-auth` 1.7.14, `class-variance-authority` 0.7.1, `drizzle-orm` 0.45.4, `elysia` 1.4.30, `lucide-react` 1.28.0, `react` 19.3.1, `react-dom` 19.3.1, `tailwindcss` 4.3.3, `typescript` 7.0.2 e `zod` 4.6.7. O `vite` continua em 8.3.8. A web passa do `typescript` 6.0.3 para o 7.0.2: `astro sync && tsc --noEmit` e `bun run build:web` passam com ele, e o `bun.lock` perde a cópia `@tc96/web/typescript`. Nenhuma outra versão resolvida muda.

**Axis that decided it:** operating cost

## Alternatives

| Alternative | Why it was discarded |
| --- | --- |
| (a) manter as versões exatas em cada `package.json` (ADR-0008) e conferir a igualdade com um teste | O teste acusaria a divergência, mas cada subida ainda editaria dezenove arquivos. O `catalog` dá um lugar só para a versão, e o Bun já o entende. |
| (b) peers como ranges, com a cópia de desenvolvimento pelo `catalog` | O range é uma segunda versão para manter ao lado da exata, e nada publicado depende dele. Foi a primeira proposta, recusada na revisão de 2026-11-14, porque deixa a divergência do `react` no lugar. |
| (c) `overrides` com `catalog:` para toda entrada do `catalog` | Força a versão também nas dependências transitivas que não precisam disso, e esconde quando uma biblioteca pede outra versão. Só entra onde o `bun.lock` mostrar uma segunda cópia. |
| (d) um segundo catálogo para manter o `typescript` 6.0.3 na web | Nada registra um motivo para o 6.0.3, e a web tipa e constrói com o 7.0.2. |

## Consequences

- **Gains:** uma versão por biblioteca, um lugar para subi-la e nenhuma divergência entre workspaces; a divergência do `typescript` e a do `react` acabam; o `bun add` já escreve `catalog:` quando a dependência está no `catalog`.
- **Costs:**
  - um projeto nascido do template precisa portar a regra à mão: mover as dependências repetidas para o `catalog` antes de receber a B16, que falha sem isso;
  - um peer em `catalog:` é exato: `packages/ui` e `packages/tooling/test-kit` passam a pedir `react` 19.3.1, não `^19`. Dentro do monorepo isso é o que já se instalava; numa família extraída e publicada, o peer sai exato e deve ser revisto na extração;
  - subir uma biblioteca do `catalog` atinge todos os workspaces que a declaram de uma vez, e não dá para subir um workspace antes dos outros sem uma ADR que crie um catálogo nomeado;
  - (proposed) a B16 lê o `bun.lock` só quando ele existe, e compara apenas pacotes resolvidos como `nome@versão` do registry.
- **Verifiable invariants:**
  1. Uma dependência de terceiros declarada por dois ou mais workspaces, em qualquer campo de dependência, é `catalog:` em todos eles. Tipo: unit, a regra B16 do `@tc96/boundaries` (`packages/tooling/boundaries/src/catalog.ts`), rodada sobre o repositório real e sobre fixtures por `bun run test:tooling`; um teste copia os manifestos reais, devolve `6.0.3` ao `typescript` da web e vê a regra falhar.
  2. Cada entrada do `catalog` da raiz é uma versão exata e é usada por um workspace ou por um `overrides` da raiz. Tipo: unit, a mesma B16.
  3. Não há `catalogs`, `workspaces.catalog` nem `catalog:<nome>`; nenhum workspace declara `catalog`, `catalogs`, `overrides` ou `resolutions`; a raiz não declara nenhum campo de dependência. Tipo: unit, a mesma B16.
  4. Cada pacote do `catalog` resolve para exatamente uma versão no `bun.lock`, a do `catalog`. Tipo: unit, a mesma B16.

## Open questions

Nenhuma.
