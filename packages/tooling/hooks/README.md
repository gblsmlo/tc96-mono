# @tc96/hooks

Guarda `@tc96/ci-kit` e `lefthook`, as ferramentas dos hooks locais. A raiz não declara dependência: as ferramentas de desenvolvimento moram em workspaces de `tooling`.

- `lefthook.yml` da raiz estende `node_modules/@tc96/ci-kit/hooks/lefthook.yml`; `ci:affected` e `prepare` chamam `tc96-affected` e `lefthook`, que o `bun install` põe em `node_modules/.bin` (linker hoisted).
- Atualizar o kit: trocar o commit de `@tc96/ci-kit` no `catalog` do `package.json` da raiz e rodar `bun install`.
