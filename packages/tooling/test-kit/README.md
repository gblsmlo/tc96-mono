# @tc96/test-kit

The test kit of the repository (private; its `exports` point at the TypeScript source, no build). A workspace that is not tooling declares it in `devDependencies` only.

| Entry | What it gives |
| --- | --- |
| `@tc96/test-kit/pglite` | `createPgliteDb({ schema, migrationsFolder })`: PGlite in memory, migrated from a Drizzle migrations folder, `casing: 'snake_case'`; and its type `PgliteDb<TSchema>`. |
| `@tc96/test-kit/happy-dom` | A preload that registers happy-dom's browser globals. |
| `@tc96/test-kit/testing-library` | A preload, after the one above, that renders every `render` and `renderHook` under `<StrictMode>` (`configure({ reactStrictMode: true })`, ADR-0009; a call opts out with `reactStrictMode: false`), and unmounts what each test rendered and empties the body. |

A package that renders lists the two preloads, in that order, in its own `bunfig.toml` (`bun test` reads the `bunfig.toml` of the directory it runs from, so the packages without a DOM stay without one):

```toml
[test]
preload = ["@tc96/test-kit/happy-dom", "@tc96/test-kit/testing-library"]
```
