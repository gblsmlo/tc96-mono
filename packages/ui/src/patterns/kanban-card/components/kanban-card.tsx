'use client'

import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { Button } from '@tc96/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@tc96/ui/card'
import { Text } from '@tc96/ui/text'
import { cn } from '@tc96/ui/lib/cn'
import { cva } from 'class-variance-authority'
import { type ComponentProps, type ComponentPropsWithoutRef, createContext, type ReactElement, useContext } from 'react'

/**
 * `full` shows every slot; `minimal` hides the description, body and footer.
 */
export type KanbanCardDisplay = 'full' | 'minimal'

/** Class variants of the card root. */
export const kanbanCardVariants = cva(
  'relative isolate min-w-0 w-full overflow-hidden transition-colors hover:bg-card/60 has-focus-visible:ring-2 has-focus-visible:ring-primary has-focus-visible:ring-offset-2 has-focus-visible:ring-offset-background [&_[data-kanban-card-action]]:relative [&_[data-kanban-card-action]]:z-10',
  {
    defaultVariants: {
      dimmed: false,
      interactive: false,
      selected: false,
    },
    variants: {
      dimmed: {
        false: null,
        true: 'border-dashed shadow-none',
      },
      selected: {
        false: null,
        true: 'ring-2 ring-primary/40 ring-offset-2 ring-offset-background',
      },
      interactive: {
        false: null,
        true: 'cursor-pointer text-left outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background [&>:focus-visible]:outline-none',
      },
    },
  },
)

const kanbanCardHeaderVariants = cva('gap-1 in-[[data-slot=card]:has(>[data-slot=card-panel])]:pb-2', {
  variants: {
    display: {
      minimal: 'flex min-h-10 min-w-0 items-center gap-2 px-3 py-2',
      full: 'px-3 pt-3 pb-2',
    },
  },
})

const kanbanCardTitleVariants = cva('font-medium text-sm leading-5', {
  variants: {
    display: {
      minimal: 'min-w-0 flex-1 truncate',
      full: null,
    },
  },
})

const kanbanCardDescriptionVariants = cva('text-xs leading-5', {
  variants: {
    display: {
      minimal: null,
      full: 'line-clamp-3',
    },
  },
})

const kanbanCardBodyVariants = cva('grid grid-cols-[auto_minmax(0,1fr)] gap-2 px-3 pt-0 pb-3 text-sm')

const kanbanCardFooterVariants = cva(
  'min-h-9 gap-2 px-3 py-2 text-xs in-[[data-slot=card]:has(>[data-slot=card-panel])]:pt-3',
)

/** Props of `KanbanCard`. */
export interface KanbanCardProps extends useRender.ComponentProps<'article'> {
  /** Draws the card with a dashed border and reduced emphasis. */
  dimmed?: boolean
  /** `full` or `minimal`. */
  display?: KanbanCardDisplay
  /**
   * Adds the hover fill; set it when the card holds a
   * `KanbanCardOpenTrigger`.
   */
  interactive?: boolean
  /** Paints the card as selected and sets `data-state="selected"`. */
  selected?: boolean
}

export type KanbanCardActionProps = ComponentProps<typeof CardAction>
/** Props of `KanbanCardActionButton`. */
export interface KanbanCardActionButtonProps extends useRender.ComponentProps<'button'> {
  /** `icon` for a square icon button. */
  size?: 'default' | 'icon'
}
export type KanbanCardBodyProps = ComponentProps<typeof CardContent>
export type KanbanCardControlProps = ComponentPropsWithoutRef<'span'>
export type KanbanCardFieldProps = ComponentPropsWithoutRef<'div'>
export type KanbanCardFieldLabelProps = ComponentProps<typeof Text>
/** Props of `KanbanCardFieldValue`. */
export interface KanbanCardFieldValueProps extends ComponentPropsWithoutRef<'div'> {
  /**
   * Raises the value above the open trigger so its clicks never open the
   * card.
   */
  interactive?: boolean
}
export type KanbanCardDescriptionProps = ComponentProps<typeof CardDescription>
export type KanbanCardFooterProps = ComponentProps<typeof CardFooter>
export type KanbanCardHeaderProps = ComponentProps<typeof CardHeader>
export type KanbanCardOpenTriggerProps = ComponentPropsWithoutRef<'button'>
export type KanbanCardTitleProps = ComponentProps<typeof CardTitle>

const KanbanCardDisplayContext = createContext<KanbanCardDisplay>('full')
const KanbanCardFooterContext = createContext(false)

/**
 * The structural card of the board: an `article` with slots and no content
 * props. The consumer fills the slots.
 */
export function KanbanCard({
  children,
  className,
  dimmed = false,
  display = 'full',
  interactive = false,
  ref,
  render,
  selected = false,
  ...props
}: KanbanCardProps): ReactElement {
  return (
    <KanbanCardDisplayContext.Provider value={display}>
      <Card
        className={cn(kanbanCardVariants({ dimmed, interactive, selected }), className)}
        data-display={display}
        data-interactive={interactive ? '' : undefined}
        data-pattern="kanban-card"
        data-state={selected ? 'selected' : undefined}
        render={render ?? <article />}
        ref={ref as ComponentProps<typeof Card>['ref']}
        {...props}
      >
        {children}
      </Card>
    </KanbanCardDisplayContext.Provider>
  )
}

/** Top row holding the title, description and action. */
export function KanbanCardHeader({ className, ...props }: KanbanCardHeaderProps): ReactElement {
  const display = useContext(KanbanCardDisplayContext)

  return <CardHeader className={cn(kanbanCardHeaderVariants({ display }), className)} {...props} />
}

/** Title of the card. */
export function KanbanCardTitle({ className, ...props }: KanbanCardTitleProps): ReactElement {
  const display = useContext(KanbanCardDisplayContext)

  return <CardTitle className={cn(kanbanCardTitleVariants({ display }), className)} {...props} />
}

/** Secondary text under the title; hidden in the `minimal` display. */
export function KanbanCardDescription({ className, ...props }: KanbanCardDescriptionProps): ReactElement {
  const display = useContext(KanbanCardDisplayContext)

  return (
    <CardDescription
      className={cn(kanbanCardDescriptionVariants({ display }), className)}
      {...props}
      hidden={display === 'minimal' || props.hidden}
    />
  )
}

/** Slot at the header end, above the open trigger. */
export function KanbanCardAction({ className, ...props }: KanbanCardActionProps): ReactElement {
  const display = useContext(KanbanCardDisplayContext)

  return (
    <CardAction
      className={cn(display === 'minimal' && 'shrink-0 self-center', className)}
      data-kanban-card-action=""
      {...props}
    />
  )
}

/**
 * Button for the action slot; its clicks never open the card. Inside
 * `KanbanCardFooter` it is the secondary `Button`.
 */
export function KanbanCardActionButton({
  className,
  render,
  size = 'default',
  ...props
}: KanbanCardActionButtonProps): ReactElement {
  const inFooter = useContext(KanbanCardFooterContext)
  if (inFooter) {
    return (
      <Button
        className={className}
        data-kanban-card-action=""
        data-slot="kanban-card-action-button"
        render={render}
        size={size === 'icon' ? 'icon-xs' : 'xs'}
        variant="secondary"
        {...props}
      />
    )
  }
  return <HeaderActionButton className={className} render={render} size={size} {...props} />
}

function HeaderActionButton({ className, render, size, ...props }: KanbanCardActionButtonProps): ReactElement {
  const defaultProps = {
    className: cn(
      'inline-flex min-h-7 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-md border border-transparent px-1.5 text-card-foreground/70 text-xs outline-none transition-colors hover:bg-accent hover:text-card-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50',
      size === 'icon' && 'size-7 p-0',
      className,
    ),
    'data-kanban-card-action': '',
    'data-slot': 'kanban-card-action-button',
    type: 'button' as const,
  }

  return useRender({
    defaultTagName: 'button',
    props: mergeProps<'button'>(defaultProps, props),
    render,
  })
}

/**
 * Button stretched over the card that opens it; drag starts only past a
 * small distance.
 */
export function KanbanCardOpenTrigger({ className, ...props }: KanbanCardOpenTriggerProps): ReactElement {
  return (
    <button
      className={cn('absolute inset-0 cursor-pointer rounded-[inherit] outline-none', className)}
      data-slot="kanban-card-open-trigger"
      type="button"
      {...props}
    />
  )
}

/** Two-column grid of fields; hidden in the `minimal` display. */
export function KanbanCardBody({ className, ...props }: KanbanCardBodyProps): ReactElement {
  const display = useContext(KanbanCardDisplayContext)

  return (
    <CardContent
      className={cn(kanbanCardBodyVariants(), className)}
      {...props}
      hidden={display === 'minimal' || props.hidden}
    />
  )
}

/** One row of the body: a label and a value. */
export function KanbanCardField({ className, ...props }: KanbanCardFieldProps): ReactElement {
  return (
    <div
      className={cn('col-span-2 grid min-w-0 grid-cols-subgrid', className)}
      data-slot="kanban-card-field"
      {...props}
    />
  )
}

/** Label column of a field; the widest label sets the column width. */
export function KanbanCardFieldLabel({ className, ...props }: KanbanCardFieldLabelProps): ReactElement {
  return (
    <Text
      className={cn(
        'flex max-h-6 min-w-0 items-center gap-2 whitespace-nowrap [&>svg]:size-3.5 [&>svg]:shrink-0',
        className,
      )}
      data-slot="kanban-card-field-label"
      foreground="muted"
      size="sm"
      {...props}
    />
  )
}

/** Value of a field; `interactive` lets it hold controls. */
export function KanbanCardFieldValue({
  className,
  interactive = false,
  ...props
}: KanbanCardFieldValueProps): ReactElement {
  return (
    <div
      className={cn('flex min-w-0 flex-1 items-center tabular-nums', className)}
      data-kanban-card-action={interactive ? '' : undefined}
      data-slot="kanban-card-field-value"
      {...props}
    />
  )
}

/** Inline control of the card, above the open trigger. */
export function KanbanCardControl({ className, ...props }: KanbanCardControlProps): ReactElement {
  return (
    <span
      className={cn('flex shrink-0 items-center gap-1', className)}
      data-kanban-card-action=""
      data-slot="kanban-card-control"
      {...props}
    />
  )
}

/**
 * Bottom row for counts, controls and the assignee; hidden in the `minimal`
 * display. A `KanbanCardActionButton` inside it is the secondary `Button`.
 */
export function KanbanCardFooter({ className, ...props }: KanbanCardFooterProps): ReactElement {
  const display = useContext(KanbanCardDisplayContext)

  return (
    <KanbanCardFooterContext.Provider value>
      <CardFooter
        className={cn(kanbanCardFooterVariants(), className)}
        {...props}
        hidden={display === 'minimal' || props.hidden}
      />
    </KanbanCardFooterContext.Provider>
  )
}
