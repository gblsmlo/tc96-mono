import { CaretDownIcon, CaretRightIcon, PlusIcon } from '@phosphor-icons/react'
import { Button } from '@tc96/ui/button'
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@tc96/ui/collapsible'
import { Empty, EmptyDescription } from '@tc96/ui/empty'
import { Separator } from '@tc96/ui/separator'
import { Skeleton } from '@tc96/ui/skeleton'
import { cn } from '@tc96/ui/lib/cn'
import { Fragment, type ReactNode, useId } from 'react'
import { CollectionGroupLabel } from '../../layout-shared/components/collection-group-label'
import { BAR_ROW_HEIGHT_CLASS } from '../../layout-shared/lib/layout-metrics'
import { DEFAULT_LOADING_ROWS } from '../../layout-shared/lib/skeleton-keys'
import type { CollectionGroup } from '../../layout-shared/types/collection-records'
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
  /** Pixels the collapse button moves toward the title, to stay on the axis of a row checkbox that is centered over wider leading media. */
  chevronInset?: number
  /** Distance in pixels from the start of the group header to where the group icon starts, when rows keep leading media: the icon then sits on the media column and the title on `titleStart`. */
  iconStart?: number
  /** Distance in pixels from the start of the group header to where its icon or title starts, to line it up with the first column of the list header. */
  titleStart?: number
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

const GROUP_TITLE_START = 32
const GROUP_ICON_SIZE = 16
const GROUP_GAP = 8

const defaultGroupToggleLabel = (group: string, collapsed: boolean) => `${collapsed ? 'Expand' : 'Collapse'} ${group}`

/**
 * One group of the list: a sticky header with count and actions, then its
 * rows or the empty label.
 */
export function ListGroup<TRecord>({
  actions,
  chevronInset = 0,
  collapsed,
  separated = false,
  emptyGroupLabel,
  getGroupToggleLabel = defaultGroupToggleLabel,
  getKey,
  group,
  loading = false,
  loadingAnatomy,
  loadingCount = DEFAULT_LOADING_ROWS,
  loadingLabel,
  onCollapsedChange,
  renderGroupTitle,
  renderRecord,
  stickyBelowHeader = false,
  iconStart,
  titleStart,
}: ListGroupProps<TRecord>) {
  const instanceId = useId()
  const titleId = `list-group-title-${instanceId}`
  const groupLabel = typeof group.label === 'string' ? group.label : group.id
  const hasIcon = !renderGroupTitle && group.icon !== undefined
  const wrapperStart =
    hasIcon && iconStart !== undefined
      ? iconStart - GROUP_TITLE_START - chevronInset
      : titleStart === undefined
        ? undefined
        : titleStart - GROUP_TITLE_START - chevronInset
  const loadingItems = Array.from({ length: loadingCount }, (_, position) => ({
    id: `${group.id}-loading-${position + 1}`,
  }))

  return (
    <Collapsible onOpenChange={(open) => onCollapsedChange(!open)} open={!collapsed}>
      <section aria-labelledby={titleId} className="flex flex-col gap-0.5" data-slot="list-group">
        <div
          className={cn(
            'sticky z-20 flex items-center justify-between rounded-lg bg-card pe-1.5',
            BAR_ROW_HEIGHT_CLASS,
            stickyBelowHeader ? 'top-9' : 'top-0',
          )}
          data-slot="list-group-header"
        >
          <CollectionGroupLabel
            bodyStyle={wrapperStart === undefined ? undefined : { paddingInlineStart: Math.max(wrapperStart, 0) }}
            count={loading ? <Skeleton aria-hidden="true" className="h-4 w-3" /> : group.count}
            icon={hasIcon ? group.icon : undefined}
            label={renderGroupTitle?.(group) ?? group.label}
            labelAs="h2"
            labelId={titleId}
            labelStyle={
              hasIcon && iconStart !== undefined && titleStart !== undefined
                ? {
                    marginInlineStart: titleStart - iconStart - GROUP_ICON_SIZE - GROUP_GAP,
                  }
                : undefined
            }
            slot="list-group"
            toggle={
              <CollapsibleTrigger
                render={
                  <Button
                    aria-label={getGroupToggleLabel(groupLabel, collapsed)}
                    className="-me-2 sm:-me-1"
                    style={chevronInset ? { marginInlineStart: chevronInset } : undefined}
                    size="icon-sm"
                    variant="ghost"
                  />
                }
              >
                {collapsed ? <CaretRightIcon aria-hidden="true" /> : <CaretDownIcon aria-hidden="true" />}
              </CollapsibleTrigger>
            }
          />
          {actions?.onRecordAdd ? (
            <Button
              aria-label={actions.addLabel ?? `Add item to ${groupLabel}`}
              disabled={loading}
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
