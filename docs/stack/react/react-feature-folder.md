---
title: React feature folder
description: "Inside a React client's capability folder: the barrel as the public surface, imports inside and between features, path aliases, the route that only composes, slot inversion, the Next.js barrel, and the REACT-ARCH rules."
kind: guide
version: 1.0.1
origin: tc96-claude
local-changes: []
defines: REACT-ARCH
aliases:
  - REACT-ARCH
  - Feature-Based Architecture
tags:
  - frontend
  - react
  - architecture
---
# React feature folder

## Contents

- [1. Scope](#1-scope)
- [2. The barrel is the public surface](#2-the-barrel-is-the-public-surface)
- [3. Path aliases](#3-path-aliases)
- [4. Normative rules (`REACT-ARCH-*`)](#4-normative-rules-react-arch-)
- [5. The route composes, it does not implement](#5-the-route-composes-it-does-not-implement)
- [6. Note on the Next.js App Router](#6-note-on-the-nextjs-app-router)
- [7. Antipatterns](#7-antipatterns)
- [8. Self-check](#8-self-check)
- [References](#references)

---

## 1. Scope

This note decides one thing: **how code inside a React client's capability folder is exposed and imported.** It is normative: rules carry `REACT-ARCH-*` IDs, cited by the skills `react` and `react-review`.

Everything else has its own single source:

| Question | Owner |
| --- | --- |
| why code is cut by capability, the app tree, which folders a client has, what a feature folder holds | [Feature Architecture](../../foundations/feature-architecture.md) §§ 3, 8.2 and 17 |
| how the boundaries are checked (`bun lint` zones, Biome, Sheriff) | [Lint enforcement](../lint-enforcement.md), "Inside a React client" |
| when not to adopt the structure, and how to migrate to it | [Feature Architecture](../../foundations/feature-architecture.md) §§ 13 and 14 |
| why these decisions were taken, and where they depart from the source article | Arquitetura por capacidade: decisões e divergências |
| the files inside a feature (the contract, queries, forms) | the skills `tanstack-query`, `react-form` |

The folder names below follow § 8.2 of Feature Architecture: the router's files in `routes/` (or `pages/`), capabilities in `features/<c>/`, and the generic layer in `components/`, `hooks/`, `layouts/` and `config/`. A repository that chose other names (§ 17) reads these rules with its own.

---

## 2. The barrel is the public surface

`index.ts` is not an import convenience. It is **the declaration of the feature's public surface**:

```typescript
// src/features/invoices/index.ts
export { InvoicesPage } from './pages/invoices-page'
export { InvoiceForm } from './components/invoice-form'
export { invoicesQueryOptions } from './lib/invoices-queries'
export type { Invoice } from './lib/invoice-types'
```

What is **not** exported: `InvoiceCard`, the API client, the helpers. `InvoiceCard` is a detail of how the page draws the list; if it leaks, consumers depend on the feature's internal decoration and the list can no longer change on its own.

What is not in the barrel does not exist for the rest of the app. That gives three things the folder alone does not:

1. **Cheap refactoring.** Moving `invoice-card.tsx` to another subfolder breaks no consumer.
2. **Focused review.** A change in the barrel is a contract change, and shows up in the diff as such.
3. **Safe deletion.** The surface is finite and auditable.

The barrel contains **only re-exports**: no logic, no side effect, no constant. A `console.log` or an initialization in the barrel runs for everyone who touches the feature. Tests are colocated next to the file they test and never enter the barrel.

---

## 3. Path aliases

```json
{
  "compilerOptions": {
    "paths": {
      "@features/*": ["./src/features/*"],
      "@components/*": ["./src/components/*"],
      "@routes/*": ["./src/routes/*"],
      "@hooks": ["./src/hooks"],
      "@config": ["./src/config"]
    }
  }
}
```

- **No `baseUrl`.** TypeScript 7 removed it (`error TS5102: Option 'baseUrl' has been removed`). A `paths` without `baseUrl` resolves relative to the `tsconfig.json` itself, which is how the entries above are written. Verified with `tsc` 7.0.2.
- **Why some entries have `/*` and others do not.** `"@hooks/*"` only matches a specifier with something after the slash, so `from '@hooks'` would not resolve. A layer consumed only through its barrel gets the entry without a wildcard; a layer whose subfolder is the legitimate address (`@features/invoices`, `@components/ui`) gets the one with `/*`. Declaring both forms for one layer reopens the deep import.
- **No `@types` alias.** `@types/` is the npm scope for declaration packages, and `paths` resolves before `node_modules`. Use a prefix the registry does not have (`@app-types`).
- **Every tool reads the same aliases.** The bundler and the test runner must agree with `tsconfig.json`; three configs that disagree is the classic "works in the build, breaks in the test".

---

## 4. Normative rules (`REACT-ARCH-*`)

A finding cites the ID, the file and the line; it does not paraphrase the rule. "lint" in the last column means the check of Feature Architecture § 13, "Inside a React client".

| ID | Rule | Severity | Verification |
| --- | --- | --- | --- |
| `REACT-ARCH-01` | Group by capability, not by technical role (`ARCH-APP-02`). | critical | review |
| `REACT-ARCH-02` | Every feature exposes `index.ts`. Nothing outside it is public. | critical | review |
| `REACT-ARCH-03` | The barrel contains only re-exports: no logic, no side effect. | critical | review |
| `REACT-ARCH-04` | Inside the feature, **relative** imports. Never its own alias, never its own barrel. | critical | lint (`import/no-cycle`) |
| `REACT-ARCH-05` | Between modules with a barrel (another feature, `@components/ui`), import through the **barrel**. Deep imports are forbidden. | critical | lint |
| `REACT-ARCH-06` | The generic layer (`components/`, `hooks/`, `layouts/`, `config/`) knows no capability and no route. | critical | lint |
| `REACT-ARCH-07` | Dependency flows router files → `features/` → generic. Never backwards. | critical | lint |
| `REACT-ARCH-08` | Extraction into a shared module requires the **third consumer** (`MONO-12`). | high | review |
| `REACT-ARCH-09` | The route composes and loads. The journey belongs to the feature. | high | review (bench test, § 5) |
| `REACT-ARCH-10` | An import cycle is an error, not a warning. | high | lint (`import/no-cycle`) |
| `REACT-ARCH-11` | Types leave the barrel with `export type`. | medium | review |
| `REACT-ARCH-12` | kebab-case in every file and directory. | medium | review |

### `REACT-ARCH-04` — why the cycle check catches it

Importing the feature's own barrel from inside it creates a real cycle:

```
features/invoices/index.ts
  → features/invoices/components/invoice-card.tsx
    → @features/invoices   (= features/invoices/index.ts)
```

In native ESM, using a `const` or `class` before initialization throws a `ReferenceError`; in CJS or transpiled output it becomes a silent `undefined` export. Both depend on evaluation order and are expensive to diagnose. Relative imports inside the feature remove the whole class of bug.

**Partial coverage.** The cycle only closes when the file that imports its own alias is reachable from the barrel. An internal file nobody re-exports can import `@features/invoices` without a cycle: it violates `REACT-ARCH-04` and passes lint. That residue stays in review.

### Sibling features: import, then extract

A sibling may import a sibling **through its barrel** (`MONO-12`, `REACT-ARCH-05`); deep imports stay forbidden. The three moves are different, and confusing them is the most common mistake:

| Consumers | Move | Rule |
| --- | --- | --- |
| 1 | stays where it is, private | `REACT-ARCH-02` |
| 2 | the second **imports the barrel** of the first: no copy, no extraction | `REACT-ARCH-05` |
| 3 | extracts into `features/core/<capability>/` and cuts the direct edges | `REACT-ARCH-08` |

A capability the specification already names for three consumers is created in `features/core/<capability>/` from the start: `REACT-ARCH-08` forbids presuming the third consumer, not reading it. A component that knows no capability's vocabulary never enters this table: it is `@components/ui` from its first consumer. Why the progressive variant was chosen over the source article's ban: see the decisions note in § 1.

### Generic layer that needs to show a capability

The header is generic, but it must show a currency selector, which belongs to a capability. `REACT-ARCH-06` forbids the header from importing it. The way out is always **inversion through a slot**:

```tsx
// src/components/layout/header.tsx — generic, does not know what it receives
export function Header({ actions }: { actions?: ReactNode }) {
  return <header><Logo />{actions}</header>
}

// src/routes/__root.tsx — the shell composes both layers
import { Header } from '@components/layout'
import { CurrencySelector } from '@features/core/currencies'

export const Route = createRootRoute({
  component: () => <><Header actions={<CurrencySelector />} /><Outlet /></>,
})
```

The generic layer **receives** a capability, it never fetches it.

---

## 5. The route composes, it does not implement

```tsx
// src/routes/invoices/index.tsx
import { createFileRoute } from '@tanstack/react-router'
import { InvoicesPage, invoicesQueryOptions } from '@features/invoices'

export const Route = createFileRoute('/invoices/')({
  loader: ({ context }) => context.queryClient.ensureQueryData(invoicesQueryOptions()),
  component: InvoicesPage,
})
```

The route decides **which** capability appears at a path and what to preload; it does not know how an invoice is drawn. The objective test of `REACT-ARCH-09`, for a file in the router's folder:

- it declares no `useState`, `useReducer` or `useEffect`;
- it imports nothing from `@components/`: the feature assembles the UI;
- it imports only from `@features/*` and the router;
- its body fits on one screen without scrolling.

**Exception: the shell.** The root route and persistent layouts survive between navigations. They may import the generic layout; they still assemble and never hold a capability's state or logic.

When the router's file convention collides with the feature folders, use virtual routes rather than dismantling the features (`tanstack-router`, virtual file routes).

---

## 6. Note on the Next.js App Router

In Next, `app/` **is** the router's folder; `src/features/` stays the same. Two precautions change the barrel's design:

- **`'use client'` contaminates the barrel.** An `index.ts` that re-exports a client component together with server utilities drags the whole module into the client bundle. In a mixed feature, keep two surfaces, `index.ts` (server) and `client.ts` (client), and import each in its context.
- **Large barrels cost build time.** The bundler walks every re-export even when the consumer uses one symbol. Keep the barrel small; Next's `experimental.optimizePackageImports` targets `node_modules` packages, not local barrels.

---

## 7. Antipatterns

| Antipattern | Why it hurts | Fix | Rule |
| --- | --- | --- | --- |
| `import { X } from '@features/invoices/components/invoice-card'` | ties the consumer to the internal layout; moving the file breaks the app | export it in the barrel, import `@features/invoices` | `REACT-ARCH-05` |
| `import { … } from '@features/invoices'` inside `features/invoices/` | cycle through `index.ts`; `undefined` at runtime | relative path | `REACT-ARCH-04` |
| logic in `index.ts` | runs for every consumer | the barrel only re-exports | `REACT-ARCH-03` |
| a capability's helper in `hooks/` or `components/` | the generic layer stops being reusable | move it into `features/<c>/` | `REACT-ARCH-06` |
| a generic `features/common/` folder | ownerless dumping ground | name it by capability: `features/core/permissions/` | `REACT-ARCH-08` |
| a route file with state or a request | the journey leaked out of the feature | move it into a feature page | `REACT-ARCH-09` |

Folder-level antipatterns (a folder per feature, empty subfolders, a capability per screen) are Feature Architecture § 12; component-level ones are React - Patterns § 8.

---

## 8. Self-check

- [ ] Every import from another feature goes through its barrel (`REACT-ARCH-05`)
- [ ] No import inside a feature uses its own alias or barrel (`REACT-ARCH-04`)
- [ ] The barrel only re-exports, and types leave it with `export type` (`REACT-ARCH-03`, `REACT-ARCH-11`)
- [ ] Nothing in the generic layer imports a capability or a route (`REACT-ARCH-06`)
- [ ] No feature imports a route; every route passes the bench test (`REACT-ARCH-07`, `REACT-ARCH-09`)
- [ ] Tests are colocated, outside the barrel
- [ ] Files and folders in kebab-case (`REACT-ARCH-12`)
- [ ] The repository's import check of Feature Architecture § 13 passes

---

## References

- [Feature Architecture](../../foundations/feature-architecture.md): the structure this note works inside.
- Arquitetura por capacidade: decisões e divergências: the reasons and the source article.
- Architecture in React: the decision axes of a React architecture.
- React - Patterns: what goes inside a component.
- [TypeScript, `paths`](https://www.typescriptlang.org/tsconfig/#paths): alias resolution.
- Arquitetura por capacidade: decisões e divergências
