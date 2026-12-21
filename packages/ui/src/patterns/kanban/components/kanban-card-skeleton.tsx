import { viewStatusLabels } from '@tc96/ui/lib/vocabulary'
import { Skeleton } from '@tc96/ui/skeleton'
import { cn } from '@tc96/ui/lib/cn'
import type { ReactElement } from 'react'
import {
  KanbanCard,
  KanbanCardAction,
  KanbanCardBody,
  KanbanCardDescription,
  KanbanCardField,
  KanbanCardFooter,
  KanbanCardHeader,
  type KanbanCardProps,
  KanbanCardTitle,
} from '../../kanban-card/components/kanban-card'
import { skeletonKeys } from '../../layout-shared/lib/skeleton-keys'

/** The parts of the card the skeleton mirrors. */
export interface KanbanCardSkeletonAnatomy {
  /** Draws the assignee placeholder in the footer. */
  assignee?: boolean
  /** Number of count placeholders in the footer. */
  counts?: number
  /** Lines of the description placeholder. */
  descriptionLines?: number
  /** Number of field rows in the body. */
  fields?: number
  /** Draws the action menu placeholder. */
  menu?: boolean
}

/** Props of `KanbanCardSkeleton`. */
export interface KanbanCardSkeletonProps
  extends KanbanCardSkeletonAnatomy, Omit<KanbanCardProps, 'aria-busy' | 'aria-label' | 'children' | 'role' | 'title'> {
  /** Accessible name of the busy skeleton. */
  label?: string
}

const descriptionWidths = ['w-full', 'w-4/5', 'w-2/3'] as const
const valueWidths = ['w-20', 'w-16', 'w-24'] as const

/** A loading placeholder with the height of the loaded card. */
export function KanbanCardSkeleton({
  assignee = true,
  className,
  counts = 1,
  descriptionLines = 2,
  display = 'full',
  fields = 0,
  label = viewStatusLabels.loadingCard,
  menu = false,
  ...props
}: KanbanCardSkeletonProps): ReactElement {
  // `article` não pode ser `status`: um `output`, que já é status, envolve
  // o card sem caixa própria, e o card fica oculto da tecnologia assistiva.
  return (
    <output
      aria-busy="true"
      aria-label={label}
      className="contents"
      data-counts={counts}
      data-description-lines={descriptionLines}
      data-fields={fields}
    >
      <KanbanCard
        {...props}
        aria-hidden="true"
        className={cn('pointer-events-none select-none', className)}
        display={display}
      >
        <KanbanCardHeader aria-hidden="true">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <KanbanCardTitle className="min-w-0 flex-1">
              <Skeleton className="my-0.5 h-4 w-2/3" />
            </KanbanCardTitle>
            {display === 'minimal' && assignee ? <Skeleton className="size-6 shrink-0 rounded-full" /> : null}
          </div>
          {descriptionLines > 0 ? (
            <KanbanCardDescription className="flex flex-col">
              {skeletonKeys('description', descriptionLines).map((key, position) => (
                <Skeleton
                  className={cn('my-1 h-3', descriptionWidths[position % descriptionWidths.length])}
                  key={key}
                />
              ))}
            </KanbanCardDescription>
          ) : null}
          {menu ? (
            <KanbanCardAction>
              <Skeleton className="size-7 rounded-md" />
            </KanbanCardAction>
          ) : null}
        </KanbanCardHeader>
        {fields > 0 ? (
          <KanbanCardBody aria-hidden="true">
            {skeletonKeys('field', fields).map((key, position) => (
              <KanbanCardField key={key}>
                <Skeleton className="my-0.5 h-4 w-14" />
                <Skeleton className={cn('my-0.5 h-4', valueWidths[position % valueWidths.length])} />
              </KanbanCardField>
            ))}
          </KanbanCardBody>
        ) : null}
        {counts > 0 || assignee ? (
          <KanbanCardFooter aria-hidden="true">
            <div className="flex min-w-0 flex-1 items-center gap-1">
              {skeletonKeys('count', counts).map((key) => (
                <Skeleton className="h-7 w-10 rounded-md sm:h-6" key={key} />
              ))}
            </div>
            {assignee ? <Skeleton className="ml-auto size-6 shrink-0 rounded-full" /> : null}
          </KanbanCardFooter>
        ) : null}
      </KanbanCard>
    </output>
  )
}
