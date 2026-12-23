# Requirements

Status: verified · Applies to: monorepo

As versões do runtime, das ferramentas e das bibliotecas com que este
repositório roda, e as opções do compilador. Cada linha diz onde a versão está
fixada; mudar uma versão é um pull request próprio, e mudar uma regra desta
página é uma decisão em [decisions/](decisions/README.md).

As versões vêm do `packageManager` e do `catalog` do `package.json` da raiz
([guidelines/packages.md](guidelines/packages.md)); uma dependência que só um
workspace usa fica fixada no `package.json` dele.

## Core

O runtime e a linguagem de todos os workspaces.

| Tool | Version | Pinned in | Guide |
|---|---|---|---|
| Bun | 1.5.0 | `packageManager` da raiz; imagens `oven/bun:1.5.0-alpine` dos Dockerfiles | [stack/typescript/bun.md](stack/typescript/bun.md) |
| TypeScript | 7.0.2 | `catalog` da raiz | — |
| `@types/bun` | 1.5.0 | `catalog` da raiz, igual ao Bun | [stack/typescript/bun.md](stack/typescript/bun.md) |

O template do harness tc96 pede TypeScript 7.1.2; o projeto fica no 7.0.2 até
um pull request próprio subir a versão.

## Compiler options

Todo workspace estende `@tc96/config/tsconfig.base.json`; um workspace React
estende `@tc96/config/tsconfig.react.json`, que acrescenta `"jsx":
"react-jsx"`, `"lib": ["ESNext", "DOM", "DOM.Iterable"]` e
`"types": ["vite/client", "bun"]`.

```json
{
  "compilerOptions": {
    "target": "ESNext",
    "module": "Preserve",
    "moduleResolution": "bundler",
    "moduleDetection": "force",
    "lib": ["ESNext"],
    "types": ["bun"],
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "skipLibCheck": true,
    "verbatimModuleSyntax": true,
    "noEmit": true
  }
}
```

| Option | Required by |
|---|---|
| `"strict": true` | todo stack guide |
| `"types": ["bun"]`, `"moduleResolution": "bundler"`, `"noEmit": true` | [stack/typescript/bun.md](stack/typescript/bun.md) § 4 |
| `"noUncheckedIndexedAccess": true`, `"verbatimModuleSyntax": true` | escolha do projeto |

O template do harness tc96 pede também `"exactOptionalPropertyTypes": true`.
O projeto ainda não liga essa opção: ligá-la é um pull request próprio, com os
erros de tipo que ela revelar.

## Tooling

O que confere e barra o código; como cada um roda está em
[foundations/tooling.md](foundations/tooling.md) e [guidelines/ci.md](guidelines/ci.md).

| Tool | Version | Pinned in | Guide |
|---|---|---|---|
| `bun lint`, `bun fmt` | os do Bun 1.5.0 | `packageManager` da raiz; configuração em `.oxlintrc.json` e no `[fmt]` do `bunfig.toml` | [stack/lint-enforcement.md](stack/lint-enforcement.md) |
| moon | 3.0.0-alpha.2 | `devDependencies` da raiz e `versionConstraint` em `.moon/workspace.yml` | [guidelines/ci.md](guidelines/ci.md) |
| knip | 6.55.0 | `@tc96/lint-rules` | — |
| oxlint | 1.89.0 | `@tc96/lint-rules`, só no teste das regras próprias | — |
| Lefthook | 2.3.2 | `@tc96/hooks`; os hooks vêm de `@tc96/ci-kit` | [stack/typescript/lefthook.md](stack/typescript/lefthook.md) |
| `@tc96/ci-kit` | `github:gblsmlo/tc96-ci-kit#50a60c1` | `catalog` da raiz | [guidelines/ci.md](guidelines/ci.md) |
| actionlint, zizmor | 1.7.12, 1.32.0 | `.github/workflows/ci.yml`, com o checksum de cada download | [guidelines/ci.md](guidelines/ci.md) |
| Playwright | 1.65.1 | `apps/playwright` | [guidelines/testing.md](guidelines/testing.md) |
| drizzle-kit | 0.31.11 | `packages/infra/database` | — |

## Stack

As bibliotecas com que o código é escrito. "Kind" diz como os workspaces a
declaram.

| Library | Version | Kind | Pinned in | Guide |
|---|---|---|---|---|
| react, react-dom | 19.3.0, a versão embutida no React Native 0.88 ([0020](decisions/0020-optional-native-apps.md)) | runtime | `catalog` | — |
| `@types/react`, `@types/react-dom` | 19.3.0 | dev | `catalog` | — |
| vite | 8.3.8 | dev | `catalog`, também em `overrides` | — |
| tailwindcss, `@tailwindcss/vite` | 4.3.3 | dev | `catalog` | — |
| `@base-ui/react` | 1.8.0 | runtime | `catalog` | — |
| class-variance-authority | 0.7.1 | runtime | `catalog` | — |
| lucide-react | 1.28.0 | runtime | `catalog` | — |
| `@phosphor-icons/react` | 2.1.10 | runtime | `catalog` | — |
| `@tanstack/react-form` | 1.33.5 | runtime | `catalog` | — |
| `@tanstack/react-router` | 1.170.46 | runtime | `apps/admin` | [stack/typescript/tanstack-router.md](stack/typescript/tanstack-router.md) |
| expo | 58.1.5 | runtime | `apps/mobile` | — |
| react-native | 0.88.2 | runtime | `apps/mobile` | — |
| `@better-auth/expo` | 1.7.14, igual ao better-auth | runtime | `catalog` | — |
| tauri | 2.13.1, no `Cargo.lock` | runtime | `apps/desktop` | — |
| `@tauri-apps/cli` | 2.13.1 | dev | `apps/desktop` | — |
| `@tanstack/react-query` | 5.107.1 | runtime | `apps/admin` | — |
| `@tanstack/react-start` | 1.169.4 | runtime | `apps/admin` | — |
| elysia | 1.4.30 | runtime | `catalog` | — |
| `@elysia/eden` | 1.4.10 | runtime e dev | `catalog` | — |
| better-auth | 1.7.14 | runtime | `catalog` | — |
| zod | 4.6.7 | runtime | `catalog` | — |
| drizzle-orm | 0.45.4 | runtime | `catalog` | — |
| postgres | 3.4.9 | dev | `packages/infra/database` | — |
| `@electric-sql/pglite` | 0.5.12 | dev (testes), runtime num workspace | `catalog` | — |
| `@opentelemetry/api` | 1.10.0 | runtime | `catalog` | — |
| `@opentelemetry/sdk-trace` | 3.0.0 | runtime e dev | `catalog` | — |
| `@testing-library/react` | 16.3.3 | dev | `catalog` | [guidelines/testing.md](guidelines/testing.md) |
| `@testing-library/user-event` | 14.6.8 | dev | `catalog` | [guidelines/testing.md](guidelines/testing.md) |
