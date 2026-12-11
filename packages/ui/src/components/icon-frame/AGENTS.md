# IconFrame

IconFrame is the decorative frame around the icon of an asset, a category, a channel, a step or a state: a circle or a rounded square with the icon centered, tinted from a brand or status color or left plain. It never carries meaning by itself; the text next to it names the thing.

It is a repo-owned ui component, built on the Base UI `useRender` hook like `Badge`. Every change to how it looks starts in `TOKENS.md`, the blueprint, and is then copied into `icon-frame.tsx`.

## Map

- `icon-frame.tsx`: `IconFrame`, `IconFrameProps`, `iconFrameVariants`, `iconFrameStyle` and the value lists `iconFrameShapes`, `iconFrameSizes`, `iconFrameVariantNames` with their types.
- `index.ts`: the barrel `@tc96/ui/icon-frame` resolves to.
- `TOKENS.md`: the blueprint of the base, shapes, sizes and variants.
- `ACCESSIBILITY.md`: decorative role and contrast decisions.

## Architecture

- `icon-frame.tsx` imports only Base UI (`useRender`, `mergeProps`), `class-variance-authority` and `cn` from `@tc96/ui/lib/cn`.
- Resolution: `packages/ui/package.json` exports `./icon-frame` as `./src/components/icon-frame/index.ts`, ahead of the `./*` pattern.

## Dependents

- `packages/ui/src/patterns/surfaces/state/composition/state-surface/state-surface.tsx`.
- `packages/ui/src/blocks`: `shell/shared/workspace-switcher.tsx`, `documents/documents-fields.tsx`.

## Invariants

- `TOKENS.md` and `icon-frame.tsx` carry the same classes.
- The frame is decorative: `aria-hidden="true"` is a default prop, overridable only through props for the rare frame that is the only content of a named control.
- `color` is applied inline by `iconFrameStyle`: in `variant="color"` it sets `color` and a 6% `color-mix` background, in `variant="plain"` only `color`. Without `color` the frame uses `bg-muted text-foreground` (or a transparent background in `plain`).
- An icon without a `size-*` class takes the size of the frame's size step; a `size-*` class on the icon wins.
- `data-shape`, `data-size` and `data-variant` always carry the resolved values, defaults included.

## Styling

- `data-slot`: `icon-frame`, with `data-shape`, `data-size` and `data-variant`.
- `iconFrameVariants` and `iconFrameStyle` are exported for an element that cannot be passed to `render`.
- A brand or status color goes through `color`, not a `bg-*`/`text-*` class: `color` keeps the tint and the icon color in step.

## Verify

```bash
bun run --filter '@tc96/ui' typecheck
bun run --filter '@tc96/ui' test
```
