# @tc96/boundaries

The runner of the dependency rules of the template (kind `runner`, private): it reads the `tc96` manifest of every workspace (`apps/*` and `packages/**`) and checks the nine kinds and the matrix of `.specs/TEMPLATE.md` section 5, the platform of each `exports` entry, `tc96.forbidden`, the feature boundaries inside the apps, the root toolchain, the root catalog, and generates the `[[lint.overrides]]` of `bunfig.toml [lint]`.

```sh
bun packages/tooling/boundaries/src/cli.ts               # check every rule, list every violation, exit 1 on any
bun packages/tooling/boundaries/src/cli.ts --write-lint  # regenerate the [lint] region of bunfig.toml (bun run lint:generate)
```

| Rule | What fails |
| --- | --- |
| B1 | a workspace without a valid `tc96` (family explicit, one of the nine kinds, one platform per entry of a `contract`, `sdk` or `client`), or a `package.json` under `apps/*` or `packages/**` outside `workspaces` |
| B2 | an import in `src/**` outside the matrix: nobody imports an `app` (MONO-02) but another app with a whole `import type`; a `domain` imports only a `contract`, never `infra` (ADR-0011); `infra` imports `infra`, and a `domain` only with `import type`, declared in `devDependencies` (a store implements the domain's port); an `sdk` imports `infra` only with `import type`, declared in `devDependencies`; only an `app` imports a `ui` |
| B3 | an import in `src/**` not declared (`import type` may use `devDependencies`) |
| B4 | a cycle in the declared graph between workspaces, in every dependency field, `devDependencies` included (a domain declaring back the infra that implements it) |
| B5 | an import between `sdk` and `client` |
| B6 | an import across two families |
| B7 | a kit in `dependencies` of a workspace that is not tooling, or in its `src/**` |
| B8 | any import of, or dependency on, a runner |
| B9 | an entry's files using what its platform forbids (`node:*` in a browser entry, `window` in a server one, React in an isomorphic one) |
| B11 | an import of a `tc96.forbidden` name, or the name in any dependency field. The apps forbid what belongs to another process: the web forbids `@tc96/auth-config`, `@tc96/auth-api`, `@tc96/database` and `@tc96/observability`, the admin `@tc96/auth-config`, `@tc96/auth-api` and `@tc96/database`, the api `@tc96/auth-actions`, `@tc96/auth-forms`, `@tc96/auth-hooks` and `@tc96/ui` |
| B12 | Vite+ in the root `package.json` or a root `vite.config.*`; a `vendor/` folder; a `file:` tarball in any dependency or override |
| B13 | `bunfig.toml [lint]` different from what `--write-lint` writes |
| B14 | a `dependencies` entry of `packages/auth/*` that no `src/**` imports |
| B15 | in the `src/**` of an app, a relative import that crosses a feature boundary: `src/components/**` importing `src/features/**` (the `components/` part of REACT-ARCH-06), or a file outside `src/features/<name>` importing anything of it but its `index.ts` (REACT-ARCH-05); `test/**` may import a feature's private module. Not fenced yet: `src/hooks/`, `src/lib/`, `src/utils/` and `src/layouts/` importing a feature, and features nested under one top-level feature, which may reach each other's files |
| B16 | the root catalog (ADR-0010): a third-party dependency declared by two or more workspaces, in any dependency field (peers included), that is not `catalog:` in one of them; a root `catalog` entry that is not an exact version (a range, a tag, `workspace:`, an alias) or that nothing uses (a workspace's `catalog:` or a root `overrides` value `catalog:`, as `vite`); a named catalog (`catalogs`, `workspaces.catalog`, a `catalog:<name>` reference); a `catalog:` with no entry; `catalog`, `catalogs`, `overrides` or `resolutions` in a workspace `package.json`; any dependency field in the root `package.json` (it holds `catalog` and `overrides` only); a catalog package that `bun.lock` resolves to two versions (the fix is a root `overrides` entry `catalog:`), to a version other than the catalog's, or not at all (unless only an optional peer uses it, which Bun does not install). A dependency of a single workspace keeps its exact version in place |
| — | two `test/` files with the same content; a root `[test] preload`; a DOM preload in a workspace with no browser entry |

`test/**` answers to the same import rules as `src/**`, with three allowances: a kit declared in `devDependencies`, an sdk test importing the infra it injects (`createTestDb`), and an infra test importing the domain it implements (a store composed with the real use-cases). A test is read without its string and template literals, because the entries tests quote forbidden imports as fixtures; `src/**` is read as text, strings included, so a type-only import counts. A relative import is resolved against its file and must stay inside its workspace. An `.astro` file is read by its frontmatter (the script between its two `---` fences), as a `src/**` file in `src/**` and as a test in `test/**`: its template is not code. Only Astro's virtual modules (`astro:*`) and the runtime modules (`node:*`, `bun:*`) are not packages to declare. `bun test` here runs the rules over the real repository and over fixtures that prove each rule refuses what it forbids; the root runs it with `bun run test:tooling`.

## Known limits

- `.astro` files are read by their frontmatter only: an import in a `<script>` block or in a template expression escapes every rule. With `linker = "hoisted"`, an import in a `<script>` block still resolves from the root `node_modules`, undeclared or forbidden, and is bundled into the browser.
- Config files are not read: only `src/**` and `test/**` are, so `vite.config.ts`, `astro.config.mjs`, `drizzle.config.ts` and the like answer to no rule (and B14 stays limited to `packages/auth/*`, since the apps declare packages only their config uses).
- The build outputs (`dist`, `.output`, `.tanstack`, `.astro`), `drizzle/` and the admin's generated `routeTree.gen.ts` are skipped.
- `@tc96/ui` declares no `platform`: its `exports` are wildcards (`./*` → `./src/components/*.tsx`), which name no single source file, so B9 does not scan it. `@tc96/utils` declares `isomorphic` and is scanned.
- B16 reads `bun.lock` only when it exists (CI installs with `--frozen-lockfile`, so it does there), and reads its `packages` by the resolved `name@version`: a git or tarball dependency of a catalog name is not a version it compares.
- The string scan of the tests does not understand regex literals: a regex that holds a quote can hide or reveal an import (none does today).
