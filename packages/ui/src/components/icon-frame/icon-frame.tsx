'use client'

import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { cn } from '@tc96/ui/lib/cn'
import { cva, type VariantProps } from 'class-variance-authority'
import type * as React from 'react'

export const iconFrameVariants = cva('inline-flex shrink-0 items-center justify-center [&_svg]:shrink-0', {
  defaultVariants: {
    shape: 'circle',
    size: 'default',
    variant: 'color',
  },
  variants: {
    shape: {
      circle: 'rounded-full',
      rounded: 'rounded-lg',
    },
    size: {
      xs: 'size-6 [&_svg:not([class*=size-])]:size-4',
      sm: 'size-8 [&_svg:not([class*=size-])]:size-4',
      default: 'size-9 [&_svg:not([class*=size-])]:size-4.5',
      lg: 'size-11 [&_svg:not([class*=size-])]:size-5',
      xl: 'size-14 [&_svg:not([class*=size-])]:size-6',
    },
    variant: {
      color: 'bg-muted text-foreground',
      plain: 'bg-transparent text-foreground',
    },
  },
})

export const iconFrameShapes = ['circle', 'rounded'] as const
export type IconFrameShape = (typeof iconFrameShapes)[number]
export const iconFrameSizes = ['xs', 'sm', 'default', 'lg', 'xl'] as const
export type IconFrameSize = (typeof iconFrameSizes)[number]
export const iconFrameVariantNames = ['color', 'plain'] as const
export type IconFrameVariant = (typeof iconFrameVariantNames)[number]

type IconFrameVariantProps = VariantProps<typeof iconFrameVariants>

export interface IconFrameProps extends useRender.ComponentProps<'span'> {
  /**
   * Brand or status color as any CSS color. It sets the icon color and, in `variant="color"`, a 6% tint of it as the background.
   * Without it the frame uses `bg-muted text-foreground`.
   */
  color?: string
  /** Outline of the frame: a circle or a rounded square. */
  shape?: IconFrameShape
  /** Side of the frame, and the default size of an icon inside it. An icon with its own `size-*` class keeps it. */
  size?: IconFrameSize
  /** `"color"` fills the frame with a tint; `"plain"` keeps the background transparent and only colors the icon. */
  variant?: IconFrameVariant
}

/**
 * Inline style that applies `color` to a frame, for an element that cannot be passed to `render`.
 * @param color Any CSS color, or `undefined` for no style.
 * @param variant `"plain"` sets only `color`; any other variant also adds a 6% tint as background.
 * @returns The style object, or `undefined` when there is no color.
 */
export function iconFrameStyle(
  color: string | undefined,
  variant: IconFrameVariantProps['variant'],
): React.CSSProperties | undefined {
  if (!color) return undefined
  return variant === 'plain'
    ? { color }
    : {
        backgroundColor: `color-mix(in srgb, ${color} 6%, transparent)`,
        color,
      }
}

/**
 * The decorative frame around the icon of an asset, a category, a channel, a step or a state: a `span` with the icon centered.
 * It is `aria-hidden="true"` by default and never carries meaning on its own, so the text next to it must name the thing.
 * Use `render` to change the element.
 */
export function IconFrame({
  className,
  color,
  render,
  shape = 'circle',
  size = 'default',
  style,
  variant = 'color',
  ...props
}: IconFrameProps): React.ReactElement {
  const defaultProps = {
    'aria-hidden': true,
    className: cn(iconFrameVariants({ shape, size, variant }), className),
    'data-shape': shape,
    'data-size': size,
    'data-slot': 'icon-frame',
    'data-variant': variant,
    style: { ...iconFrameStyle(color, variant), ...style },
  }

  return useRender({
    defaultTagName: 'span',
    props: mergeProps<'span'>(defaultProps, props),
    render,
  })
}
