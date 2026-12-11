# Text

Text is the typographic element of the workspace: a label, a description, a heading or a truncated cell, set by props on the theme's type scale instead of loose `text-*` and `font-*` classes. It is a `span` by default and becomes a heading, a paragraph or a label through `render`, so the element carries the semantics and the props carry the look.

It is a repo-owned ui component, built on the Base UI `useRender` hook like `Badge`. Every change to how it looks starts in `TOKENS.md`, the blueprint, and is then copied into `text.tsx`.

## Map

- `text.tsx`: `Text`, `TextProps`, `textVariants`, `textSizes` and `TextSize`.
- `index.ts`: the barrel `@tc96/ui/text` resolves to.
- `TOKENS.md`: the blueprint and single source of truth of the look, one block per variant value.
- `ACCESSIBILITY.md`: element, contrast and truncation decisions.

## Architecture

- `text.tsx` imports only Base UI (`useRender`, `mergeProps`), `class-variance-authority` and `cn` from `@tc96/ui/lib/cn`.
- Resolution: `packages/ui/package.json` exports `./text` as `./src/components/text/index.ts`, ahead of the `./*` pattern.

## Dependents

- `packages/ui/src/patterns`: `toolbar` (`collection-toolbar-heading.tsx`), `kanban-card` (`kanban-card.tsx`).
- `apps/admin/src/layouts/workspace-layout.tsx`.

## Invariants

- `TOKENS.md` and `text.tsx` carry the same classes.
- Four variants have defaults, `family="sans"`, `foreground="base"`, `size="base"` and `weight="normal"`, so a bare `Text` is body text in the theme foreground. `align`, `leading`, `tracking` and `truncate` have no default and set no class until passed.
- `size` follows the Tailwind scale one to one (`xs` to `8xl`, `text-<size>`), so the line height is the theme's for that size unless `leading` overrides it.
- A heading is `Text` with `render={<h2 />}` and `family="heading"`; the element, never the size, gives the level.
- `foreground="destructive"` reads `--destructive-foreground`, the text-on-surface pair, never `--destructive`.

## Styling

- `data-slot`: `text`.
- `textVariants` is exported for an element that cannot be passed to `render`; prefer `render`.
- `className` is merged last. Color is a `foreground` value; a raw color class on `Text` bypasses the theme.

## Verify

```bash
bun run --filter '@tc96/ui' typecheck
bun run --filter '@tc96/ui' test
```
