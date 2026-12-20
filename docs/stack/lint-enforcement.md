---
title: Lint enforcement
kind: guide
description: "The tools that check the boundaries of Feature Architecture § 13: bun lint zones (default), bun test over the imports, Biome overrides, Sheriff, and the rules of a React client."
version: 1.0.0
origin: tc96-claude
local-changes: []
rules: [ARCH, ARCH-APP, REACT-ARCH]
---
# Lint enforcement

The boundaries this checks and what a lint rule cannot express: [Feature Architecture § 13](../foundations/feature-architecture.md#13-enforcement).

The default toolchain is Bun's own: `bun lint` for the per-path import rules, `bun test` for what a lint rule cannot express, `bun check` for the types. Biome and Sheriff are alternatives for a repository that already uses them. Whatever the tool, the thing to check is that it runs in the CI gate and fails on a planted case (`MONO-11`).

| Tool | Role | Scale | Status here |
| --- | --- | --- | --- |
| `bun lint` with `import/no-restricted-paths` zones | **default**: one zone per arrow that must not exist | monorepo and app | verified, Bun 1.5.0 |
| `bun test` over the imports | **complement**: rules a zone cannot express (a type-only exception, counting consumers) | monorepo and app | verified, Bun 1.5.0 |
| Biome `noRestrictedImports` overrides | **alternative** to `bun lint`, for a repository on Biome | monorepo and app | verified, Biome 2.5.14 |
| Sheriff `sheriff verify` | **alternative** at the app scale: modules with an `index.ts` door and tag rules between them | inside one app | verified, `@sheriff-arch/sheriff-core` on Bun 1.5.0 |

**Bun version.** "Bun 1.5.0" in this section is the build `1.5.0-canary.1+3786cb60a`, a canary. Bun's documentation does not say whether `bun lint` and `bun fmt` are stable, and their rule names and config keys may still change. Pin the Bun version the CI gate installs, and when upgrading it, rerun one planted case per zone before trusting a green run (`MONO-11`). A repository that needs a stable linter today takes Biome, the alternative below.

### `bun lint` at the monorepo root (default)

One `bunfig.toml` at the root. `bunfig.toml` has no per-path overrides, so each boundary is a **zone** of `import/no-restricted-paths`: the files of `target` may not import what resolves under `from`. A zone follows workspace packages to their folder, so `@acme/infra-database` is caught by `from = "./packages/infra"`; a technical package is caught by its folder under `node_modules`.

```toml
[lint.rules]
"import/no-relative-packages" = "error"
"import/no-cycle" = "error"
"import/no-restricted-paths" = ["error", { zones = [
  { target = "./packages/core", from = ["./packages/infra", "./apps", "./node_modules/drizzle-orm"], message = "ARCH-04: the domain depends on nothing technical." },
  { target = "./apps/api/src/features", from = ["./packages/infra", "./node_modules/drizzle-orm"], message = "ARCH-APP-03: a module calls use-cases." },
  { target = ["./apps/admin", "./apps/web"], from = ["./packages/infra", "./node_modules/drizzle-orm"], message = "ARCH-12: the browser never receives infra." },
  { target = "./apps/admin", from = "./apps/web", message = "ARCH-APP-07: a client never imports another client." },
  { target = "./apps/web", from = "./apps/admin", message = "ARCH-APP-07: a client never imports another client." },
  { target = ["./packages/helpers", "./apps/api/src/http"], from = ["./packages/core", "./packages/infra", "./apps/api/src/features"], message = "ARCH-09: the generic layer knows no capability." },
] }]
```

`import/no-relative-packages` enforces the workspace half of `ARCH-08` (no relative path across workspaces); `import/no-cycle` replaces Biome's `noImportCycles`. Extend each `from` list with the SDKs and drivers the repository uses (`./node_modules/postgres`, `./node_modules/elysia`). Run `bun lint` without `--fix` to verify.

**Verified** with Bun **1.5.0** on a fixture shaped like Feature Architecture § 7: with the clean files, no error; with one planted import per zone (`drizzle-orm` in `core`, infra in a server feature, infra in a client, a client importing a client, `http/` importing a feature, a helper importing a capability), each zone reports its own message.

Two limits seen in the same run:

- A zone only sees imports that **resolve**. A workspace package imported without being declared in `package.json` resolves to nothing and passes silently, so `MONO-06` (declared dependencies) is the first layer, not an optional one.
- A zone does not tell `import type` from a value import, so `import type { App } from '@acme/api'` stays allowed only because no zone forbids `apps/api` to a client. A rule that must allow types while forbidding values goes in the Bun test below.

### Alternative: Biome at the monorepo root

One `biome.json` at the root, one override per workspace type. Only the **first** matching override applies, so the `includes` below never overlap; a rule declared inside an override replaces the top-level one for those files, it does not merge with it.

```json
{
  "$schema": "https://biomejs.dev/schemas/latest/schema.json",
  "linter": {
    "rules": {
      "suspicious": { "noImportCycles": "error" }
    }
  },
  "overrides": [
    {
      "includes": ["packages/core/**"],
      "linter": {
        "rules": {
          "style": {
            "noRestrictedImports": {
              "level": "error",
              "options": {
                "patterns": [
                  {
                    "group": ["drizzle-orm", "drizzle-orm/**", "drizzle-zod", "postgres", "pg", "elysia", "@elysiajs/**", "react", "@tanstack/**"],
                    "message": "ARCH-04: the domain depends on nothing technical. Declare a gateway and implement it in infra."
                  },
                  {
                    "group": ["@acme/infra-*", "@acme/infra-*/**", "@acme/api", "@acme/api/**", "@acme/admin", "@acme/web"],
                    "message": "ARCH-04: the domain never imports infra or an app."
                  }
                ]
              }
            }
          }
        }
      }
    },
    {
      "includes": ["apps/api/src/features/**"],
      "linter": {
        "rules": {
          "style": {
            "noRestrictedImports": {
              "level": "error",
              "options": {
                "patterns": [
                  {
                    "group": ["drizzle-orm", "drizzle-orm/**", "@acme/infra-*", "@acme/infra-*/**"],
                    "message": "ARCH-APP-03: a module calls use-cases. Only app.ts builds stores and clients."
                  }
                ]
              }
            }
          }
        }
      }
    },
    {
      "includes": ["apps/admin/src/**", "apps/web/src/**"],
      "linter": {
        "rules": {
          "style": {
            "noRestrictedImports": {
              "level": "error",
              "options": {
                "patterns": [
                  {
                    "group": ["@acme/infra-*", "@acme/infra-*/**", "drizzle-orm", "drizzle-orm/**"],
                    "message": "ARCH-12: the browser never receives infra."
                  },
                  {
                    "group": ["@acme/admin", "@acme/admin/**", "@acme/web", "@acme/web/**"],
                    "message": "ARCH-APP-07: a client never imports another client."
                  }
                ]
              }
            }
          }
        }
      }
    },
    {
      "includes": ["packages/helpers/**", "packages/ui/**", "packages/env/**", "packages/vocabulary/**", "apps/api/src/http/**"],
      "linter": {
        "rules": {
          "style": {
            "noRestrictedImports": {
              "level": "error",
              "options": {
                "patterns": [
                  {
                    "group": ["@acme/core-*", "@acme/core-*/**", "@acme/infra-*", "@acme/infra-*/**", "**/features/**"],
                    "message": "ARCH-09: the generic layer knows no capability. Receive it as a parameter or a slot."
                  }
                ]
              }
            }
          }
        }
      }
    }
  ]
}
```

Replace `@acme/` with the repository's scope and extend the technical list with the SDKs it uses. Run `bunx biome check .` without `--write` to verify; a command that fixes before it reports proves nothing.

**Verified** against Biome **2.5.14** on a fixture monorepo shaped like Feature Architecture § 7: the schema is accepted, and each override fires on its planted case (`drizzle-orm` in `core`, infra in a module, infra in a client, a client importing a client, a helper importing a capability, `http/` importing a module at one and two levels up) while the clean files of Feature Architecture § 9 pass. A relative pattern such as `../modules/**` matches only one level up; `**/modules/**` matches every level.

### Complement: Bun tests over the imports

What a zone cannot express goes in one `bun test` file in the CI gate; the same file can also carry every rule, for a repository that wants one tool. Each rule is a glob of the files it governs and the specifiers they may not import; the test fails listing every `file: specifier` found.

```ts
// tests/architecture/boundaries.test.ts
import { expect, test } from 'bun:test'
import { Glob } from 'bun'

const root = new URL('../../', import.meta.url).pathname
const specifiers = /\b(?:import|export)\s+(?:type\s+)?(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]\s*\)/g

const rules = [
  { id: 'ARCH-04', files: ['packages/core/**/*.ts'], banned: [/^drizzle-orm/, /^(postgres|pg)$/, /^elysia/, /^@elysiajs\//, /^react/, /^@tanstack\//, /^@acme\/infra-/, /^@acme\/(api|admin|web)(\/|$)/] },
  { id: 'ARCH-APP-03', files: ['apps/api/src/features/**/*.ts'], banned: [/^drizzle-orm/, /^@acme\/infra-/] },
  { id: 'ARCH-12', files: ['apps/admin/src/**/*.{ts,tsx}', 'apps/web/src/**/*.{ts,tsx}'], banned: [/^drizzle-orm/, /^@acme\/infra-/] },
  { id: 'ARCH-APP-07', files: ['apps/admin/src/**/*.{ts,tsx}', 'apps/web/src/**/*.{ts,tsx}'], banned: [/^@acme\/(admin|web)(\/|$)/] },
  { id: 'ARCH-09', files: ['packages/{helpers,ui,env,vocabulary}/**/*.{ts,tsx}', 'apps/api/src/http/**/*.ts'], banned: [/^@acme\/(core|infra)-/, /\/features\//] },
]

for (const rule of rules) {
  test(`${rule.id}: no forbidden import`, async () => {
    const found: string[] = []
    for (const pattern of rule.files) {
      for await (const file of new Glob(pattern).scan({ cwd: root })) {
        if (file.includes('node_modules')) continue
        const source = await Bun.file(root + file).text()
        for (const match of source.matchAll(specifiers)) {
          const specifier = match[1] ?? match[2]
          if (rule.banned.some((ban) => ban.test(specifier))) found.push(`${file}: ${specifier}`)
        }
      }
    }
    expect(found).toEqual([])
  })
}
```

Replace `@acme/` with the repository's scope and extend each `banned` list with the SDKs it uses, as in the Biome config. The regex reads import text, not the TypeScript graph: an `import type` of a banned package is flagged too, so a rule that must allow type-only imports checks `match[0].includes('import type')` before pushing.

**Verified** with Bun **1.5.0** on a fixture shaped like Feature Architecture § 7: the clean files pass (5 tests), and one planted violation per rule (`drizzle-orm` in `core`, infra in a server feature, infra in a client, a client importing a client, `http/` importing a feature) turns all 5 red.

### Alternative: Sheriff inside one app

Sheriff checks one app's folders as modules: a folder with an `index.ts` is a module, an import past that file is an encapsulation violation (`ARCH-08`), and tags with `depRules` say which module may import which. It runs standalone with `sheriff verify`, needs TypeScript and a `tsconfig.json`, and no ESLint.

```ts
// sheriff.config.ts — the server app of § 8.1
import type { SheriffConfig } from '@sheriff-arch/sheriff-core'

export const config: SheriffConfig = {
  entryFile: 'apps/api/src/app.ts',
  modules: {
    'apps/api/src/features/<capability>': ['feature'],
    'apps/api/src/http': ['generic'],
  },
  depRules: {
    root: ['feature', 'generic', 'noTag'],
    feature: ['feature', 'generic', 'noTag'],
    generic: ['noTag'],
    noTag: ['feature', 'generic', 'noTag'],
  },
}
```

`feature: ['feature', …]` keeps the lateral edge allowed through the door, as § 5 says; the encapsulation check still refuses a deep path into a sibling. Every tag needs a rule of its own, and `http/` must have an `index.ts` to be a module.

**Verified** with `@sheriff-arch/sheriff-core` on Bun 1.5.0 (`bunx sheriff verify`): a deep import into a sibling feature and `http/` importing a feature were reported (one encapsulation violation, one dependency rule violation); the clean app reported "No issues found". On a monorepo, an import of another **workspace package** (`apps/admin` importing `@acme/infra-database`) was not reported: Sheriff does not replace the zones of `bun lint` at the monorepo scale.

### Inside a React client

The rules of [React feature folder](react/react-feature-folder.md) that a path can express, in the client's own `bunfig.toml`. The aliases are those of that note, § 3.

```toml
[lint.rules]
"import/no-cycle" = "error"
"no-restricted-imports" = ["error", { patterns = [
  { group = ["@features/*/*", "@features/*/*/**"], message = "REACT-ARCH-05: import a feature through its barrel: @features/<feature>." },
  { group = ["@components/*/*", "@components/*/*/**"], message = "REACT-ARCH-05: import a shared component through its barrel." },
] }]
"import/no-restricted-paths" = ["error", { zones = [
  { target = ["./src/components", "./src/hooks", "./src/layouts", "./src/config"], from = ["./src/features", "./src/routes"], message = "REACT-ARCH-06: the generic layer knows no capability and no route." },
  { target = "./src/features", from = "./src/routes", message = "REACT-ARCH-07: a feature never imports a route." },
] }]
```

**Verified** with `bun lint` on Bun 1.5.0, on a client shaped like Feature Architecture § 8.2: the clean tree reported nothing; four planted cases were each reported with their message: a deep import into a sibling feature (`REACT-ARCH-05`), a generic component importing a feature (`REACT-ARCH-06`), a feature importing a route (`REACT-ARCH-07`), and a feature importing its own barrel (`import/no-cycle`, `REACT-ARCH-04`). With Biome, the same patterns go in `noRestrictedImports` overrides per folder and the cycle in `noImportCycles`, as in the monorepo example above.
