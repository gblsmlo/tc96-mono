'use client'

import { cn } from '@tc96/ui/lib/cn'
import type { ReactNode } from 'react'
import type { PropertyIcon } from '../../shared/property-catalog'
import { PropertySurface, type PropertySurfaceProps, type PropertyVariant } from '../../shared/property-surface'

/** When the trailing content of an `IconLabelProperty` shows. */
export type IconLabelPropertyTrailingVisibility = 'always' | 'hover'

/** Props of `IconLabelProperty`. */
export interface IconLabelPropertyProps {
  /** Text of the value. */
  label: ReactNode
  /** Accessible name. The trigger reads `<ariaLabel>: <value>` and a read-only value reads as an image with this name. */
  ariaLabel?: string
  /** Classes added to the root element. */
  className?: string
  /** Icon that names the value. */
  icon?: PropertyIcon
  /** Classes added to the icon. */
  iconClassName?: string
  /** Content placed before the icon. */
  leading?: ReactNode
  /** Marks the value as absent: the surface turns muted. */
  muted?: boolean
  /** Replaces the surface element, such as a `button`. */
  render?: PropertySurfaceProps['render']
  /** Content placed after the label. */
  trailing?: ReactNode
  /** `always` keeps the trailing content visible; `hover` shows it on hover and focus. */
  trailingVisibility?: IconLabelPropertyTrailingVisibility
  /** `badge` fills the surface; `plain` draws inline text with no fill. */
  variant?: PropertyVariant
}

/** The base of the text-like displays: an icon, a label and optional leading and trailing content on a property surface. */
export function IconLabelProperty({
  ariaLabel,
  className,
  icon: Icon,
  iconClassName,
  label,
  leading,
  muted = false,
  render,
  trailing,
  trailingVisibility = 'always',
  variant = 'badge',
}: Readonly<IconLabelPropertyProps>) {
  const hidesTrailing = Boolean(trailing) && trailingVisibility === 'hover'

  return (
    <PropertySurface
      aria-label={ariaLabel ? `${ariaLabel}: ${typeof label === 'string' ? label : ''}`.trim() : undefined}
      className={cn('max-w-full', hidesTrailing && 'group/property', className)}
      muted={muted}
      render={render}
      {...(trailing && ariaLabel ? { role: 'group' } : {})}
      variant={variant}
    >
      {leading}
      {Icon ? <Icon aria-hidden className={cn('size-4', iconClassName)} data-slot="property-icon" /> : null}
      <span className="truncate">{label}</span>
      {hidesTrailing ? (
        <span
          className="pointer-coarse:opacity-100 flex shrink-0 self-stretch items-center opacity-0 transition-opacity group-focus-within/property:opacity-100 group-hover/property:opacity-100"
          data-slot="property-trailing"
        >
          {trailing}
        </span>
      ) : (
        trailing
      )}
    </PropertySurface>
  )
}
