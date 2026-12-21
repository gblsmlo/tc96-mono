import { viewStatusLabels } from '@tc96/ui/lib/vocabulary'
import { Skeleton } from '@tc96/ui/skeleton'
import { cn } from '@tc96/ui/lib/cn'
import type { ReactElement } from 'react'
import { skeletonKeys } from '../../layout-shared/lib/skeleton-keys'
import { ListRow, ListRowBody, ListRowField, ListRowLeading, ListRowTrailing } from './list-row'

/** Leading placeholder of the skeleton row. */
export type ListRowSkeletonMedia = 'avatar' | 'checkbox' | 'icon' | 'none'

/** The parts of the row the skeleton mirrors. */
export interface ListRowSkeletonAnatomy {
  /** Draws the action placeholder. */
  action?: boolean
  /** One or two text lines. */
  lines?: 1 | 2
  /** Leading placeholder: avatar, icon or none. */
  media?: ListRowSkeletonMedia
  /** Number of field placeholders. */
  pills?: number
  /** Width of each column field, a class or pixels, the width of its header cell; when set they replace `pills` and draw in the row's field area. */
  fields?: readonly { readonly className?: string; readonly width?: number }[]
}

/** Props of `ListRowSkeleton`. */
export interface ListRowSkeletonProps extends ListRowSkeletonAnatomy {
  /** Accessible name of the busy skeleton. */
  label?: string
}

const mediaClassName = {
  avatar: 'size-8 rounded-full',
  checkbox: 'me-3 size-4 rounded-sm',
  icon: 'size-9 rounded-lg',
} as const

const pillWidths = ['w-20', 'w-16', 'w-24'] as const

/** A loading placeholder with the height of the loaded row. */
export function ListRowSkeleton({
  action = true,
  label = viewStatusLabels.loadingItem,
  fields,
  lines = 2,
  media = 'icon',
  pills = 3,
}: ListRowSkeletonProps): ReactElement {
  // `article` não pode ser `status`: um `output`, que já é status, envolve
  // o item sem caixa própria, e o item fica oculto da tecnologia assistiva.
  return (
    <output
      aria-busy="true"
      aria-label={label}
      className="contents"
      data-lines={lines}
      data-media={media}
      data-pills={pills}
    >
      <ListRow aria-hidden="true">
        {media === 'none' ? null : (
          <ListRowLeading aria-hidden="true">
            <Skeleton className={mediaClassName[media]} />
          </ListRowLeading>
        )}
        <ListRowBody aria-hidden="true">
          <Skeleton className="my-0.5 h-4 w-1/3" />
          {lines === 2 ? <Skeleton className="my-0.5 h-4 w-1/2" /> : null}
        </ListRowBody>
        {fields === undefined ? null : (
          <ListRowTrailing aria-hidden="true">
            <ListRowField always columns>
              {skeletonKeys('field', fields.length).map((key, position) => (
                <span
                  className={cn('flex shrink-0', fields[position]?.className)}
                  key={key}
                  style={{ width: fields[position]?.width }}
                >
                  <Skeleton className="h-5 w-3/4 rounded-full" />
                </span>
              ))}
            </ListRowField>
          </ListRowTrailing>
        )}
        {fields === undefined && (pills > 0 || action) ? (
          <ListRowTrailing aria-hidden="true">
            {pills > 0 ? (
              <div className="hidden items-center gap-2 md:flex">
                {skeletonKeys('pill', pills).map((key, position) => (
                  <Skeleton className={cn('h-6 rounded-full', pillWidths[position % pillWidths.length])} key={key} />
                ))}
              </div>
            ) : null}
            {action ? <Skeleton className="-me-1.5 size-7 rounded-md" /> : null}
          </ListRowTrailing>
        ) : null}
      </ListRow>
    </output>
  )
}
