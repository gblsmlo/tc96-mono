# @tc96/lint-rules

Plugin JavaScript do oxlint com as regras próprias do repositório.

- `tc96/no-import-meta-env`: `import.meta.env` só é lido no módulo de env da app (`src/env.ts`), por `createEnv` de `@tc96/env`.
- O teste roda o `oxlint` (devDependency deste pacote) sobre um arquivo temporário.
- O pacote também guarda o `oxlint` e o `knip` que o `bun run lint` roda (`oxlint && knip`), com as regras de import no `.oxlintrc.json` e a configuração do knip no `knip.json`, ambos na raiz.
- Nenhuma configuração do repositório carrega o plugin ainda. Na web, `apps/web/test/env-boundary.test.ts` cobre a mesma regra.
