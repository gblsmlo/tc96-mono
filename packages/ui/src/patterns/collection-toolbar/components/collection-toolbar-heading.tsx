'use client'

import { Text } from '@tc96/ui/text'
import { cn } from '@tc96/ui/lib/cn'
import type { ComponentProps, ReactElement, ReactNode } from 'react'

export type CollectionToolbarHeadingProps = ComponentProps<'div'>

export interface CollectionToolbarTitleProps {
  children: ReactNode
  /** Extra classes for the title. */
  className?: string
}

export interface CollectionToolbarDescriptionProps {
  children?: ReactNode
  /** Extra classes for the description. */
  className?: string
}

/** Wraps the title and the description of a toolbar placed in `left`. */
export function CollectionToolbarHeading({
  className,
  ...props
}: Readonly<CollectionToolbarHeadingProps>): ReactElement {
  return <div className={cn('min-w-0', className)} data-slot="collection-toolbar-heading" {...props} />
}

/** The `h2` title of the collection. */
export function CollectionToolbarTitle({ children, className }: Readonly<CollectionToolbarTitleProps>): ReactElement {
  return (
    <Text
      className={cn('truncate leading-tight', className)}
      data-slot="collection-toolbar-title"
      family="heading"
      render={(props) => <h2 {...props} />}
      size="base"
      weight="semibold"
    >
      {children}
    </Text>
  )
}

/** Muted line under the title. Renders nothing when empty. */
export function CollectionToolbarDescription({
  children,
  className,
}: Readonly<CollectionToolbarDescriptionProps>): ReactElement | null {
  if (children == null || children === '') return null

  return (
    <Text
      className={cn('truncate leading-tight', className)}
      data-slot="collection-toolbar-description"
      foreground="muted"
      render={(props) => <p {...props} />}
      size="sm"
    >
      {children}
    </Text>
  )
}
