'use client'

import { Meter as MeterPrimitive } from '@base-ui/react/meter'
import { cn } from '@tc96/ui/lib/cn'
import { cva } from 'class-variance-authority'
import type * as React from 'react'

export const gaugeVariantNames = ['bar', 'segmented', 'ring'] as const
export type GaugeVariant = (typeof gaugeVariantNames)[number]
export const gaugeSizes = ['sm', 'default', 'lg'] as const
export type GaugeSize = (typeof gaugeSizes)[number]
export const gaugeTones = ['primary', 'foreground', 'success', 'warning', 'destructive', 'info'] as const
export type GaugeTone = (typeof gaugeTones)[number]

export const gaugeVariants = cva('', {
  defaultVariants: { variant: 'bar' },
  variants: {
    variant: {
      bar: 'block w-full',
      segmented: 'block w-full',
      ring: 'relative inline-flex shrink-0',
    },
  },
})

const gaugeTrackVariants = cva('block w-full overflow-hidden rounded-full', {
  defaultVariants: { size: 'default' },
  variants: {
    size: {
      sm: 'h-1',
      default: 'h-2',
      lg: 'h-3',
    },
  },
})

const gaugeRingSizeVariants = cva('', {
  defaultVariants: { size: 'default' },
  variants: {
    size: {
      sm: 'size-10',
      default: 'size-14',
      lg: 'size-20',
    },
  },
})

const gaugeFillVariants = cva('', {
  defaultVariants: { tone: 'primary' },
  variants: {
    tone: {
      primary: 'bg-primary',
      foreground: 'bg-foreground',
      success: 'bg-success',
      warning: 'bg-warning',
      destructive: 'bg-destructive',
      info: 'bg-info',
    },
  },
})

const gaugeStrokeVariants = cva('', {
  defaultVariants: { tone: 'primary' },
  variants: {
    tone: {
      primary: 'stroke-primary',
      foreground: 'stroke-foreground',
      success: 'stroke-success',
      warning: 'stroke-warning',
      destructive: 'stroke-destructive',
      info: 'stroke-info',
    },
  },
})

const RING_RADIUS = 42
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

export function gaugeRatio(value: number, min: number, max: number): number {
  return max > min ? Math.min(Math.max((value - min) / (max - min), 0), 1) : 0
}

export function filledSegments(ratio: number, segments: number): number {
  return segments > 0 ? Math.round(Math.min(Math.max(ratio, 0), 1) * segments) : 0
}

function GaugeRingGraphic({
  children,
  color,
  empty,
  ratio,
  strokeWidth,
  tone,
}: {
  children?: React.ReactNode
  color?: string
  empty: boolean
  ratio: number
  strokeWidth: number
  tone: GaugeTone
}): React.ReactElement {
  return (
    <>
      <svg aria-hidden="true" className="-rotate-90 size-full" viewBox="0 0 100 100">
        <circle
          className={empty ? 'stroke-input' : 'stroke-muted'}
          cx="50"
          cy="50"
          fill="none"
          r={RING_RADIUS}
          strokeDasharray={empty ? '6 10' : undefined}
          strokeWidth={strokeWidth}
        />
        {empty ? null : (
          <circle
            className={cn(
              'transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none',
              gaugeStrokeVariants({ tone }),
            )}
            cx="50"
            cy="50"
            data-slot="gauge-indicator"
            fill="none"
            r={RING_RADIUS}
            strokeDasharray={RING_CIRCUMFERENCE}
            strokeDashoffset={RING_CIRCUMFERENCE * (1 - Math.min(Math.max(ratio, 0), 1))}
            style={color ? { stroke: color } : undefined}
            strokeLinecap="round"
            strokeWidth={strokeWidth}
          />
        )}
      </svg>
      {children ? <span className="absolute inset-0 flex flex-col items-center justify-center">{children}</span> : null}
    </>
  )
}

export interface GaugeRingProps extends Omit<React.ComponentProps<'div'>, 'children' | 'color'> {
  /** Content centered inside the ring, such as the formatted value. */
  children?: React.ReactNode
  /** CSS color of the arc. Wins over `tone`; `data-tone` still reports `tone`. */
  color?: string
  /** Draws a dashed empty track with no arc and sets `data-empty="true"`. Not the same as a ratio of zero. */
  empty?: boolean
  /** Share of the ring that is filled, from `0` to `1`; values outside are clamped. */
  ratio: number
  /** Diameter of the ring. */
  size?: GaugeSize
  /** Stroke width in viewBox units (the ring is drawn in a 100 by 100 box). */
  strokeWidth?: number
  /** Color token of the arc. */
  tone?: GaugeTone
}

/**
 * A decorative ring (`div` with `aria-hidden="true"`) that draws a ratio as an arc, with no meter semantics.
 * Pair it with visible text that carries the value; use `Gauge` with `variant="ring"` when the value must be announced.
 */
export function GaugeRing({
  children,
  className,
  color,
  empty = false,
  ratio,
  size = 'default',
  strokeWidth = 10,
  tone = 'primary',
  ...props
}: GaugeRingProps): React.ReactElement {
  return (
    <div
      aria-hidden="true"
      className={cn(gaugeVariants({ variant: 'ring' }), gaugeRingSizeVariants({ size }), className)}
      data-empty={empty ? 'true' : undefined}
      data-size={size}
      data-slot="gauge-ring"
      data-tone={tone}
      {...props}
    >
      <GaugeRingGraphic color={color} empty={empty} ratio={empty ? 0 : ratio} strokeWidth={strokeWidth} tone={tone}>
        {children}
      </GaugeRingGraphic>
    </div>
  )
}

export interface GaugeProps extends Omit<MeterPrimitive.Root.Props, 'children' | 'className'> {
  /** Content centered inside the ring; used only when `variant` is `"ring"`. */
  children?: React.ReactNode
  /** Classes added to the meter root, after the variant and size classes. */
  className?: string
  /** CSS color of the fill (indicator, filled segments or ring arc). Wins over `tone`; `data-tone` still reports `tone`. */
  color?: string
  /** Drops the fill and sets `data-empty="true"`, for a value that does not exist yet. Not the same as `value` zero. */
  empty?: boolean
  /** Number of segments when `variant` is `"segmented"`; `Math.round(ratio * segments)` of them are filled. */
  segments?: number
  /** Bar and segment thickness, or ring diameter. */
  size?: GaugeSize
  /** Ring stroke width in viewBox units; used only when `variant` is `"ring"`. */
  strokeWidth?: number
  /** Color token of the fill. */
  tone?: GaugeTone
  /** Shape of the gauge: a continuous bar, a row of segments or a ring. */
  variant?: GaugeVariant
}

/**
 * Shows how much of a range one value fills, as a bar, a row of segments or a ring, on the Base UI `Meter` (`role="meter"`).
 * `value` is clamped to `[min, max]` before it reaches the meter. Name it with `aria-label` or `aria-labelledby` on a visible label; the segments and the ring drawing are `aria-hidden`.
 */
export function Gauge({
  children,
  className,
  color,
  empty = false,
  max = 100,
  min = 0,
  segments = 10,
  size = 'default',
  strokeWidth = 10,
  tone = 'primary',
  value,
  variant = 'bar',
  ...props
}: GaugeProps): React.ReactElement {
  const fillStyle = color ? { backgroundColor: color } : undefined
  const ratio = empty ? 0 : gaugeRatio(value, min, max)
  const filled = filledSegments(ratio, segments)

  return (
    <MeterPrimitive.Root
      className={cn(
        gaugeVariants({ variant }),
        variant === 'ring' ? gaugeRingSizeVariants({ size }) : undefined,
        className,
      )}
      data-empty={empty ? 'true' : undefined}
      data-size={size}
      data-slot="gauge"
      data-tone={tone}
      data-variant={variant}
      max={max}
      min={min}
      value={Math.min(Math.max(value, min), max)}
      {...props}
    >
      {variant === 'bar' ? (
        <MeterPrimitive.Track className={cn(gaugeTrackVariants({ size }), 'bg-muted')} data-slot="gauge-track">
          {empty ? null : (
            <MeterPrimitive.Indicator
              className={cn(
                'block h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none',
                gaugeFillVariants({ tone }),
              )}
              data-slot="gauge-indicator"
              style={fillStyle}
            />
          )}
        </MeterPrimitive.Track>
      ) : null}
      {variant === 'segmented' ? (
        <MeterPrimitive.Track
          className={cn(gaugeTrackVariants({ size }), 'flex gap-0.5 rounded-none')}
          data-slot="gauge-track"
        >
          {Array.from({ length: segments }, (_, segment) => (
            <span
              aria-hidden="true"
              className={cn('flex-1 rounded-full', segment < filled ? gaugeFillVariants({ tone }) : 'bg-muted')}
              data-filled={segment < filled ? 'true' : 'false'}
              style={segment < filled ? fillStyle : undefined}
              data-slot="gauge-segment"
              key={segment}
            />
          ))}
        </MeterPrimitive.Track>
      ) : null}
      {variant === 'ring' ? (
        <GaugeRingGraphic color={color} empty={empty} ratio={ratio} strokeWidth={strokeWidth} tone={tone}>
          {children}
        </GaugeRingGraphic>
      ) : null}
    </MeterPrimitive.Root>
  )
}

export interface GaugeStackPart {
  /** CSS color of the part; defaults to the `--chart-1` to `--chart-5` tokens in order. */
  color?: string
  /** Stable key of the part. */
  id: string
  /** Accessible text of the part, already formatted by the consumer, read by screen readers only. */
  label: React.ReactNode
  /** Weight of the part; each part grows in proportion to it, and a negative value counts as zero. */
  value: number
}

export interface GaugeStackProps extends Omit<React.ComponentProps<'ul'>, 'children'> {
  /** The parts of the total, in order. */
  parts: readonly GaugeStackPart[]
  /** Bar thickness. */
  size?: GaugeSize
}

/**
 * A bar split into parts that shows how a total divides, as a `ul` with one `li` per part.
 * The label of each part is its whole accessible text; the component composes nothing.
 */
export function GaugeStack({ className, parts, size = 'default', ...props }: GaugeStackProps): React.ReactElement {
  return (
    <ul
      className={cn(gaugeTrackVariants({ size }), 'flex gap-0.5', className)}
      data-size={size}
      data-slot="gauge-stack"
      {...props}
    >
      {parts.map((part, index) => (
        <li
          className="h-full min-w-0.5 rounded-full"
          data-slot="gauge-stack-part"
          key={part.id}
          style={{
            backgroundColor: part.color ?? `var(--chart-${(index % 5) + 1})`,
            flexBasis: 0,
            flexGrow: Math.max(part.value, 0),
          }}
        >
          <span className="sr-only">{part.label}</span>
        </li>
      ))}
    </ul>
  )
}
