import { CaretDownIcon, CaretRightIcon, PlusIcon } from '@phosphor-icons/react'
import { Badge } from '@tc96/ui/badge'
import { Button } from '@tc96/ui/button'
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@tc96/ui/collapsible'
import { Empty, EmptyDescription } from '@tc96/ui/empty'
import { Separator } from '@tc96/ui/separator'
import { cn } from '@tc96/ui/lib/cn'
import { Fragment, type ReactNode, useId } from 'react'
import type { CollectionGroup } from '../../collection/types/collection'
import { ListRowSkeleton, type ListRowSkeletonAnatomy } from './list-row-skeleton'
import { ListViewItem } from './list-view-item'

/** Header actions of one group. */
export interface ListGroupActions {
  /** Accessible name of the add button. */
  addLabel?: string
  /** Called with the group id; omitted hides the add button. */
  onRecordAdd?: (groupId: string) => void
}

/** Props of `ListGroup`. */
export interface ListGroupProps<TRecord> {
  /** Header actions of the group. */
  actions?: ListGroupActions
  /** Whether the group is collapsed. */
  collapsed: boolean
  /** Draws a divider between the rows. */
  separated?: boolean
  /** Text shown when the group has no rows. */
  emptyGroupLabel: ReactNode
  /** Accessible name of the collapse button. */
  getGroupToggleLabel?: (group: string, collapsed: boolean) => string
  /** The group with its records. */
  group: CollectionGroup<TRecord>
  /** Called when the collapse button is pressed. */
  onCollapsedChange: (collapsed: boolean) => void
  /** Returns the row of a record. */
  renderRecord: (record: TRecord) => ReactNode
  /** Replaces the group title. */
  renderGroupTitle?: (group: CollectionGroup<TRecord>) => ReactNode
  /** Sticks the group header below the column header row. */
  stickyBelowHeader?: boolean
  /** Stable key of a record. */
  getKey: (record: TRecord) => string | number
  /** Renders skeleton rows. */
  loading?: boolean
  /** Shape of the skeleton row. */
  loadingAnatomy?: ListRowSkeletonAnatomy
  /** Skeleton rows while loading. */
  loadingCount?: number
  /** Accessible name of the skeleton rows. */
  loadingLabel?: string
}

const defaultGroupToggleLabel = (group: string, collapsed: boolean) => `${collapsed ? 'Expand' : 'Collapse'} ${group}`

/**
 * One group of the list: a sticky header with count and actions, then its
 * rows or the empty label.
 */
export function ListGroup<TRecord>({
  actions,
  collapsed,
  separated = false,
  emptyGroupLabel,
  getGroupToggleLabel = defaultGroupToggleLabel,
  getKey,
  group,
  loading = false,
  loadingAnatomy,
  loadingCount = 1,
  loadingLabel,
  onCollapsedChange,
  renderGroupTitle,
  renderRecord,
  stickyBelowHeader = false,
}: ListGroupProps<TRecord>) {
  const instanceId = useId()
  const titleId = `list-group-title-${instanceId}`
  const groupLabel = typeof group.label === 'string' ? group.label : group.id
  const loadingItems = Array.from({ length: loadingCount }, (_, position) => ({
    id: `${group.id}-loading-${position + 1}`,
  }))

  return (
    <Collapsible onOpenChange={(open) => onCollapsedChange(!open)} open={!collapsed}>
      <section aria-labelledby={titleId} className="flex flex-col gap-0.5" data-slot="list-group">
        <div
          className={cn(
            'sticky z-20 flex min-h-10 items-center justify-between rounded-lg bg-card pe-1.5',
            stickyBelowHeader ? 'top-9' : 'top-0',
          )}
          data-slot="list-group-header"
        >
          <div className="flex min-w-0 items-center gap-2">
            <CollapsibleTrigger
              render={
                <Button
                  aria-label={getGroupToggleLabel(groupLabel, collapsed)}
                  className="-me-2 sm:-me-1"
                  size="icon-sm"
                  variant="ghost"
                />
              }
            >
              {collapsed ? <CaretRightIcon aria-hidden="true" /> : <CaretDownIcon aria-hidden="true" />}
            </CollapsibleTrigger>
            {renderGroupTitle ? null : (
              <span
                className="flex size-4 shrink-0 items-center justify-center text-muted-foreground [&_svg]:size-4"
                data-slot="list-group-icon"
              >
                {group.icon}
              </span>
            )}
            <h2 className="truncate font-medium text-sm" id={titleId}>
              {renderGroupTitle?.(group) ?? group.label}
            </h2>
            <Badge className="shrink-0 tabular-nums" data-slot="list-group-count" variant="secondary">
              {group.count}
            </Badge>
          </div>
          {!loading && actions?.onRecordAdd ? (
            <Button
              aria-label={actions.addLabel ?? `Add item to ${groupLabel}`}
              onClick={() => actions.onRecordAdd?.(group.id)}
              size="icon-sm"
              variant="ghost"
            >
              <PlusIcon aria-hidden="true" />
            </Button>
          ) : null}
        </div>
        <CollapsiblePanel>
          <div className="flex flex-col gap-0.5" data-slot="list-group-items">
            {loading ? (
              loadingItems.map((record) => (
                <ListRowSkeleton
                  key={record.id}
                  {...loadingAnatomy}
                  {...(loadingLabel ? { label: loadingLabel } : {})}
                />
              ))
            ) : group.records.length ? (
              group.records.map((record, position) => (
                <Fragment key={getKey(record)}>
                  {separated && position > 0 ? <Separator className="bg-border/40" /> : null}
                  <ListViewItem record={record} renderRecord={renderRecord} />
                </Fragment>
              ))
            ) : (
              <Empty>
                <EmptyDescription>{emptyGroupLabel}</EmptyDescription>
              </Empty>
            )}
          </div>
        </CollapsiblePanel>
      </section>
    </Collapsible>
  )
}
