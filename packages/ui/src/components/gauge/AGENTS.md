# Gauge

Gauge shows how much of a range one value fills: a bar, a row of segments or a ring, all on the Base UI `Meter`, so the value is announced as a meter. `GaugeRing` is the ring drawing alone, decorative and without a meter. `GaugeStack` shows how a total splits into parts. Neither knows what the number means: the consumer passes `value`, `max`, the tone and the accessible name.

It is a repo-owned ui component. Every change to how it looks starts in `TOKENS.md`, the blueprint, and is then copied into `gauge.tsx`.

## Map

- `gauge.tsx`: `Gauge`, `GaugeRing`, `GaugeStack`, their props, `gaugeVariants`, the pure `gaugeRatio` and `filledSegments`, and the value lists `gaugeVariantNames`, `gaugeSizes`, `gaugeTones` with their types.
- `index.ts`: the barrel `@tc96/ui/gauge` resolves to.
- `TOKENS.md`: the blueprint of every part, size and tone.
- `ACCESSIBILITY.md`: roles, names and contrast.

## Architecture

- `gauge.tsx` imports only Base UI `Meter`, `class-variance-authority` and `cn` from `@tc96/ui/lib/cn`.
- Resolution: `packages/ui/package.json` exports `./gauge` as `./src/components/gauge/index.ts`, ahead of the `./*` pattern.

## Dependents

- `packages/ui/src/patterns/record-group/composition/record-group-metric/record-group-metric.tsx`.
- Not migrated, on purpose: `Progress` stays where a task runs, since that is a `progressbar`, not a `meter`.

## Invariants

- `TOKENS.md` and `gauge.tsx` carry the same classes.
- `value` is clamped to `[min, max]` before it reaches the `Meter`, and the fill uses the same ratio; `max <= min` reads as empty fill, not a division by zero.
- `empty` is not zero: it drops the indicator (and the filled segments), dashes the ring track and sets `data-empty="true"`; at zero `data-empty` is absent.
- `segmented` fills `Math.round(ratio * segments)` segments; the segments are `aria-hidden`, the meter carries the value.
- Props spread last, so a consumer can override `data-slot`.
- `color` paints the fill inline (indicator, filled segments, ring arc) and wins over `tone`; `data-tone` still reports `tone`.
- The Base UI `Meter` root renders a hidden text node (`x`), so an `aria-hidden` `Gauge` still changes the `textContent` of its container; a decorative ring is `GaugeRing`, which has no meter. `Gauge` with `variant="ring"` and `GaugeRing` share one private drawing, `GaugeRingGraphic`.
- `GaugeStack` sizes each part by `flexGrow: value`; a negative value counts as zero. The label is the part's whole accessible text: the consumer passes it already formatted (`Vendas 38,7%`), the component composes nothing.

## Styling

- `data-slot`: `gauge`, `gauge-ring`, `gauge-track`, `gauge-indicator`, `gauge-segment`, `gauge-stack`, `gauge-stack-part`; `data-variant`, `data-size`, `data-tone`, `data-empty`, and `data-filled` (`"true"` or `"false"`) on each segment.
- A part color in `GaugeStack` goes through `color` (inline), never a `bg-*` class.

## Verify

```bash
bun run --filter '@tc96/ui' typecheck
bun run --filter '@tc96/ui' test
```
