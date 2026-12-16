# @tc96/package-checks

The kit of the entries tests of the source workspaces of a family (private; its `exports` point at the TypeScript source, no build). It owns the `tc96` manifest reader (the nine kinds of `docs/architecture/overview.md`, section 4), the import scan and the platform scan of the repository, and registers the test each `packages/auth/*` workspace runs:

```ts
// test/entries.test.ts: per exports entry, that exports points at ./src, what its source imports, its platform (B9)
// and the public API of its bundle, built for the platform's target
checkEntries({ root: join(import.meta.dir, '..'), entries: { '.': { values: ['zod'], publicApi: [...], bundled: ['zod'], refuses: {...} } } })
```

Everything else (name, `exports` and the source each entry points at, the platform of each entry) is read from the package's `package.json`. A workspace that is not tooling declares this kit in `devDependencies` only.
