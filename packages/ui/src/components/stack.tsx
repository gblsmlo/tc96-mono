'use client'

import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { cn } from '@tc96/ui/lib/cn'
import { cva, type VariantProps } from 'class-variance-authority'
import type * as React from 'react'

export const stackVariants = cva('flex', {
  defaultVariants: {
    direction: 'column',
    gap: '2',
  },
  variants: {
    align: {
      baseline: 'items-baseline',
      center: 'items-center',
      end: 'items-end',
      start: 'items-start',
      stretch: 'items-stretch',
    },
    direction: {
      column: 'flex-col',
      row: 'flex-row',
    },
    gap: {
      '0': 'gap-0',
      '1': 'gap-1',
      '2': 'gap-2',
      '3': 'gap-3',
      '4': 'gap-4',
      '6': 'gap-6',
      '8': 'gap-8',
    },
    justify: {
      between: 'justify-between',
      center: 'justify-center',
      end: 'justify-end',
      start: 'justify-start',
    },
    wrap: {
      true: 'flex-wrap',
    },
  },
})

type StackVariantProps = VariantProps<typeof stackVariants>

export interface StackProps extends useRender.ComponentProps<'div'> {
  /** Alignment on the cross axis (`align-items`). Not set by default, so children stretch. */
  align?: StackVariantProps['align']
  /** Main axis: `column` stacks children vertically, `row` lines them up. Defaults to `column`. */
  direction?: StackVariantProps['direction']
  /** Gap between children on the Tailwind spacing scale, `2` by default. */
  gap?: StackVariantProps['gap']
  /** Distribution on the main axis (`justify-content`). */
  justify?: StackVariantProps['justify']
  /** Lets children wrap onto new lines when they do not fit. */
  wrap?: StackVariantProps['wrap']
}

/** A flex container that spaces its children in one direction. Renders a `div`; `render` swaps the element. */
export function Stack({
  align,
  className,
  direction,
  gap,
  justify,
  render,
  wrap,
  ...props
}: StackProps): React.ReactElement {
  const defaultProps = {
    className: cn(stackVariants({ align, direction, gap, justify, wrap }), className),
    'data-slot': 'stack',
  }

  return useRender({
    defaultTagName: 'div',
    props: mergeProps<'div'>(defaultProps, props),
    render,
  })
}
