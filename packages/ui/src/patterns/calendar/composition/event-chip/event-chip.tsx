'use client'

import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { cn } from '@tc96/ui/lib/cn'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentPropsWithoutRef, ReactElement } from 'react'

/** Visual tone of the chip: `primary`, `success`, `warning` or `destructive`. */
export type EventChipTone = VariantProps<typeof eventChipVariants>['tone']
/** Chip layout: `chip` (single row) or `block` (fills its container). */
export type EventChipDisplay = 'block' | 'chip'

/** Class variants of `EventChip` for `completed`, `display` and `tone`. */
export const eventChipVariants = cva(
  'relative isolate flex min-w-0 select-none overflow-hidden rounded-md border-s-2 text-start text-xs leading-4 has-focus-visible:ring-2 has-focus-visible:ring-primary [&_[data-calendar-item-action]]:relative [&_[data-calendar-item-action]]:z-10',
  {
    defaultVariants: {
      completed: false,
      display: 'chip',
      tone: 'primary',
    },
    variants: {
      completed: {
        // Concluída aparece com distinção visual, nunca some (TASK-044).
        false: null,
        true: '[&_[data-slot=calendar-event-chip-time]]:text-muted-foreground [&_[data-slot=calendar-event-chip-time]]:opacity-100 [&_[data-slot=calendar-event-chip-title]]:text-muted-foreground [&_[data-slot=calendar-event-chip-title]]:line-through',
      },
      display: {
        block:
          'h-full w-full flex-col gap-0.5 px-2 py-1 [&_[data-slot=calendar-event-chip-time]]:order-last [&_[data-slot=calendar-event-chip-title]]:flex-initial [@container_calendar-item_(height<2.625rem)]:flex-row [@container_calendar-item_(height<2.625rem)]:flex-wrap [@container_calendar-item_(height<2.625rem)]:content-start [@container_calendar-item_(height<2.625rem)]:gap-x-1 [@container_calendar-item_(height<2.625rem)]:gap-y-6 [@container_calendar-item_(height<2.625rem)]:py-0.5 [@container_calendar-item_(width<3.5rem)]:px-px',
        chip: 'w-full items-center gap-1 px-1.5 py-0.5',
      },
      tone: {
        destructive: 'border-s-destructive bg-destructive/8 text-destructive-foreground dark:bg-destructive/16',
        primary: 'border-s-primary/50 bg-primary/5 text-foreground dark:bg-primary/8',
        success: 'border-s-success bg-success/8 text-success-foreground dark:bg-success/16',
        warning: 'border-s-warning bg-warning/8 text-warning-foreground dark:bg-warning/16',
      },
    },
  },
)

/** Props of `EventChip`. Also accepts `render` and the props of an `article`. */
export interface EventChipProps extends useRender.ComponentProps<'article'> {
  /** Distinção visual de item concluído (`TASK-044`). */
  completed?: boolean
  /** `chip` é a linha única do mês e da faixa all-day; `block` preenche o segmento do time grid. */
  display?: EventChipDisplay
  /** Vocabulário visual neutro — o consumidor mapeia o domínio para um tom. */
  tone?: EventChipTone
}

/** Props of `EventChipTime`: those of a `time`. */
export type EventChipTimeProps = ComponentPropsWithoutRef<'time'>
/** Props of `EventChipTitle`: those of a `span`. */
export type EventChipTitleProps = ComponentPropsWithoutRef<'span'>
/** Props of `EventChipOpenTrigger`: those of a `button`. */
export type EventChipOpenTriggerProps = ComponentPropsWithoutRef<'button'>

/** Calendar item as a compact `article`, with a tone stripe and a completed state. Compose it with the Time, Title and OpenTrigger parts. */
export function EventChip({
  className,
  completed = false,
  display = 'chip',
  render,
  tone = 'primary',
  ...props
}: EventChipProps): ReactElement {
  const defaultProps = {
    className: cn(eventChipVariants({ completed, display, tone }), className),
    'data-completed': completed ? '' : undefined,
    'data-display': display,
    'data-slot': 'calendar-event-chip',
    'data-tone': tone,
  }

  return useRender({
    defaultTagName: 'article',
    props: mergeProps<'article'>(defaultProps, props),
    render,
  })
}

/** Start time of the chip; keeps its width and is dimmed. */
export function EventChipTime({ className, ...props }: EventChipTimeProps): ReactElement {
  return (
    <time
      className={cn('shrink-0 whitespace-nowrap font-medium tabular-nums opacity-70', className)}
      data-slot="calendar-event-chip-time"
      {...props}
    />
  )
}

/** Title of the chip; truncates and takes the remaining width. */
export function EventChipTitle({ className, ...props }: EventChipTitleProps): ReactElement {
  return (
    <span
      className={cn('min-w-0 flex-1 truncate font-medium', className)}
      data-slot="calendar-event-chip-title"
      {...props}
    />
  )
}

/**
 * Alvo de clique do chip inteiro, esticado sobre ele.
 *
 * O chip é `article`, não `button`: controle interno futuro segue clicável
 * marcado com `data-calendar-item-action`, que o eleva acima deste gatilho — o
 * mesmo desenho do KanbanCard. O arraste fica numa alça fora do chip.
 */
export function EventChipOpenTrigger({ className, ...props }: EventChipOpenTriggerProps): ReactElement {
  return (
    <button
      className={cn('absolute inset-0 z-[1] cursor-pointer rounded-[inherit] outline-none', className)}
      data-slot="calendar-event-chip-open-trigger"
      type="button"
      {...props}
    />
  )
}
