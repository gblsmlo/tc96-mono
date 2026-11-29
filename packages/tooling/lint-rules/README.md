# @tc96/lint-rules

Plugin JavaScript do oxlint com as regras próprias do repositório.

- `tc96/no-import-meta-env`: `import.meta.env` só é lido no módulo de env da app (`src/env.ts`), por `createEnv` de `@tc96/env`.
- O teste roda o `oxlint` (devDependency deste pacote) sobre um arquivo temporário.
- Nenhuma configuração do repositório carrega o plugin ainda: o Bun 1.4.4 não tem `bun lint`, e a região `[lint]` do `bunfig.toml` é gerada por `bun run lint:generate`. Na web, `apps/web/test/env-boundary.test.ts` cobre a mesma regra.
