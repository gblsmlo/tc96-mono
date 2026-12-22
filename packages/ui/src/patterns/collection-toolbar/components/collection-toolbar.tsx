'use client'

import { ToolbarGroup, Toolbar as ToolbarPrimitive } from '@tc96/ui/toolbar'
import { cn } from '@tc96/ui/lib/cn'
import type { ComponentProps, ReactElement, ReactNode } from 'react'

/** `plain` drops the frame; `default` keeps the border and background of the toolbar. */
export type CollectionToolbarMode = 'default' | 'plain'

export interface CollectionToolbarProps extends Omit<ComponentProps<typeof ToolbarPrimitive>, 'children'> {
  /** Content at the midpoint of the bar. */
  center?: ReactNode
  /** Content at the start of the bar. */
  left?: ReactNode
  /** Frame of the bar. Defaults to `plain`. */
  mode?: CollectionToolbarMode
  /** Content at the end of the bar. */
  right?: ReactNode
}

export type CollectionToolbarGroupProps = ComponentProps<typeof ToolbarGroup>

/** The bar above a collection, with `left`, `center` and `right` slots and arrow-key focus between its controls. */
export function CollectionToolbar({
  'aria-label': ariaLabel = 'Controles da coleção',
  center,
  className,
  left,
  mode = 'plain',
  right,
  ...props
}: Readonly<CollectionToolbarProps>): ReactElement {
  const centered = center != null
  const spacer = centered ? <div aria-hidden="true" className="flex-1 basis-0" /> : null

  return (
    <ToolbarPrimitive
      aria-label={ariaLabel}
      className={cn(
        'min-h-9 items-center justify-between md:min-h-10',
        mode === 'plain' && 'rounded-none border-0 bg-transparent p-0',
        className,
      )}
      data-mode={mode}
      {...props}
    >
      {left != null ? (
        <ToolbarGroup className={centered ? 'min-w-0 flex-1 basis-0' : 'min-w-0'}>{left}</ToolbarGroup>
      ) : (
        spacer
      )}
      {centered ? <ToolbarGroup className="shrink-0">{center}</ToolbarGroup> : null}
      {right != null ? (
        <ToolbarGroup className={centered ? 'flex-1 basis-0 justify-end' : 'ms-auto'}>{right}</ToolbarGroup>
      ) : (
        spacer
      )}
    </ToolbarPrimitive>
  )
}

/** Groups related controls of the toolbar so arrow keys move through them together. */
export function CollectionToolbarGroup(props: CollectionToolbarGroupProps): ReactElement {
  return <ToolbarGroup {...props} />
}
