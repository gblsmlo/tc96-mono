# packages/ui
Presentation as source (kind `ui`), imported only by apps. React and `@base-ui/react` are peers.

## Rules
- Only an `app` imports `@tc96/ui`; a family never does and receives components by injection (B2). The api forbids it (B11).
- The `exports` are wildcards that name no file, so B9 does not scan this package.
- `@tc96/ui/<name>` resolves to `src/components/<name>.tsx`. A component with a folder gets its own `exports` entry pointing at the folder's `index.ts`, placed before the `./*` pattern.
- A component folder holds `<name>.tsx`, `index.ts`, `TOKENS.md`, `ACCESSIBILITY.md` and `AGENTS.md`.
- A change to how a component looks starts in its `TOKENS.md`, then is copied into the `.tsx`: both carry the same classes.
- A barrel re-exports with `export * from './<file>'`, never `export { x } from './<file>'`.
- `react`, `react-dom` and `@base-ui/react` are `peerDependencies` at `catalog:`; a dependency another workspace also declares is `catalog:` too (B16).

## Commands
```sh
bun run --filter '@tc96/ui' test
bun run --filter '@tc96/ui' typecheck
cd packages/ui && bun test ./test/workspace-store.test.ts
```

## Read before changing
- The `AGENTS.md`, `TOKENS.md` and `ACCESSIBILITY.md` of the component folder you edit.
- [boundaries README](../tooling/boundaries/README.md): what B2, B11 and B16 refuse.
