'use client'

import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { Badge } from '@tc96/ui/badge'
import { cn } from '@tc96/ui/lib/cn'
import type React from 'react'

/** Look of a property surface: `badge` fills it, `plain` draws inline text. */
export type PropertyVariant = 'badge' | 'plain'

/** Classes the badge surface adds to the COSS `Badge`. */
export const propertyBadgeClassName =
  'h-6 min-w-6 gap-1.5 px-[calc(--spacing(2.5)-1px)] text-sm sm:h-6 sm:min-w-6 sm:text-sm'

/** Props of `PropertySurface`; it also takes every prop of a `span`. */
export interface PropertySurfaceProps extends useRender.ComponentProps<'span'> {
  /** `badge` renders a 24px `secondary` badge; `plain` renders inline text with no fill. */
  variant?: PropertyVariant
  /** Marks the value as absent: the badge turns `outline` and the text `muted-foreground`. */
  muted?: boolean
}

/** The surface every display draws its value on: a badge or plain text. It renders a `span` by default and `render` swaps the element, such as a `button` for a trigger. */
export function PropertySurface({
  className,
  muted = false,
  render,
  variant = 'badge',
  ...props
}: PropertySurfaceProps): React.ReactElement {
  const state = {
    'data-slot': 'property-surface',
    'data-variant': variant,
    ...(muted ? { 'data-empty': 'true' } : {}),
    ...(props['aria-label'] && !props.role && !render ? { role: 'img' } : {}),
  }
  const plain = useRender({
    defaultTagName: 'span',
    enabled: variant !== 'badge',
    props: mergeProps<'span'>(
      {
        className: cn(
          muted ? 'text-muted-foreground' : 'text-primary',
          'inline-flex min-w-0 max-w-full items-center gap-1.5 whitespace-nowrap text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-64 [button&,a&]:cursor-pointer',
          '[button&,a&]:-ms-1.5 [button&,a&]:-my-0.5 [button&,a&]:h-6 [button&,a&]:rounded-sm [button&,a&]:px-1.5',
          '[button&,a&]:hover:bg-secondary [button&,a&]:hover:text-secondary-foreground',
          '[button&,a&]:focus-visible:bg-secondary [button&,a&]:focus-visible:text-secondary-foreground',
          '[button&,a&]:data-popup-open:bg-secondary [button&,a&]:data-popup-open:text-secondary-foreground',
          className,
        ),
        ...state,
      },
      props,
    ),
    render,
  })

  if (plain) return plain

  return (
    <Badge
      className={cn(propertyBadgeClassName, muted ? 'text-muted-foreground' : 'text-primary', className)}
      variant={muted ? 'outline' : 'secondary'}
      {...(render ? { render } : {})}
      {...state}
      {...props}
    />
  )
}
