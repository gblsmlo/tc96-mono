# @tc96/boundaries

The runner of the dependency rules of the template (kind `runner`, private): it reads the `tc96` manifest of every workspace (`apps/*` and `packages/**`) and checks the nine kinds and the matrix of `.specs/TEMPLATE.md` section 5, the platform of each `exports` entry, `tc96.forbidden`, the root toolchain, and generates the `[[lint.overrides]]` of `bunfig.toml [lint]`.

```sh
bun packages/tooling/boundaries/src/cli.ts               # check every rule, list every violation, exit 1 on any
bun packages/tooling/boundaries/src/cli.ts --write-lint  # regenerate the [lint] region of bunfig.toml (bun run lint:generate)
```

| Rule | What fails |
| --- | --- |
| B1 | a workspace without a valid `tc96` (family explicit, one of the nine kinds, one platform per entry of a `contract`, `sdk` or `client`), or a `package.json` under `apps/*` or `packages/**` outside `workspaces` |
| B2 | an import in `src/**` outside the matrix: nobody imports an `app` (MONO-02) but another app with a whole `import type`; `infra` imports only `infra`; an `sdk` imports `infra` only with `import type`, declared in `devDependencies`; only an `app` imports a `ui` |
| B3 | an import in `src/**` not declared (`import type` may use `devDependencies`) |
| B4 | a cycle in the declared graph between workspaces |
| B5 | an import between `sdk` and `client` |
| B6 | an import across two families |
| B7 | a kit in `dependencies` of a workspace that is not tooling, or in its `src/**` |
| B8 | any import of, or dependency on, a runner |
| B9 | an entry's files using what its platform forbids (`node:*` in a browser entry, `window` in a server one, React in an isomorphic one) |
| B11 | an import of a `tc96.forbidden` name |
| B12 | Vite+ in the root `package.json` or a root `vite.config.*`; a `vendor/` folder; a `file:` tarball in any dependency or override |
| B13 | `bunfig.toml [lint]` different from what `--write-lint` writes |
| B14 | a `dependencies` entry of `packages/auth/*` that no `src/**` imports |
| — | two `test/` files with the same content; a root `[test] preload`; a DOM preload in a workspace with no browser entry |

`test/**` answers only to B7 and B8, because tests quote forbidden imports as fixtures. The runner reads source text (`.ts`, `.tsx`, `.js`, `.mjs`), so a type-only import counts; `.astro` files, the build outputs and the admin's `routeTree.gen.ts` are not read. `bun test` here runs the rules over the real repository and over fixtures that prove each rule refuses what it forbids; the root runs it with `bun run test:tooling`.
