# @tc96/hooks

O `test:changed`, que todo passo local de uma entrega chama, e as ferramentas dos hooks locais, `@tc96/ci-kit` e `lefthook`. A raiz não declara dependência: as ferramentas de desenvolvimento moram em workspaces de `tooling`.

- `bun run test:changed`, da raiz: o `test` e o `typecheck` dos workspaces mudados desde o merge base com `origin/main` e dos que declaram um deles diretamente. `src/changed-scope.ts` separa os arquivos; `src/test-changed.ts` chama o git e o moon. O que ele deixa para o CI está no [guia de CI](../../../docs/guidelines/ci.md#4-na-máquina).
- `lefthook.yml` da raiz estende `node_modules/@tc96/ci-kit/hooks/lefthook.yml`; `test:changed` e `prepare` chamam `moon` e `lefthook`, que o `bun install` põe em `node_modules/.bin` (linker hoisted).
- Atualizar o kit: trocar o commit de `@tc96/ci-kit` no `catalog` do `package.json` da raiz e rodar `bun install`.
