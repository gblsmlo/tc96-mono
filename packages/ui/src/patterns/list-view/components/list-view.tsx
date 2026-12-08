'use client'

import { Empty, EmptyDescription } from '@tc96/ui/empty'
import { ScrollArea } from '@tc96/ui/scroll-area'
import { Separator } from '@tc96/ui/separator'
import { Fragment, type ReactNode, useMemo, useRef, useState } from 'react'
import { scrollbarInsetStyle, useScrollbarInsets } from '../../collection/shared/hooks/use-scrollbar-insets'

import { projectCollection } from '../../collection/shared/lib/project-collection'
import { skeletonKeys } from '../../collection/shared/lib/skeleton-keys'
import type { CollectionDefinition, CollectionGroup, CollectionGroupingId } from '../../collection/types/collection'
import { ListGroup, type ListGroupActions } from './list-group'
import { ListRowHeadingLevelContext } from './list-row'
import { ListRowSkeleton, type ListRowSkeletonAnatomy } from './list-row-skeleton'
import {
  ListViewHeader,
  ListViewHeaderCell,
  type ListViewHeaderCellProps,
  ListViewHeaderSelect,
  type ListViewHeaderSelectProps,
} from './list-view-header'
import { ListViewItem } from './list-view-item'

/** A header column: the cell props plus an `id` and a `label`. */
export interface ListViewColumn extends Omit<ListViewHeaderCellProps, 'children'> {
  id: string
  label: ReactNode
}

/** Props of `ListView`. */
export interface ListViewProps<TRecord> {
  /** The collection definition with its records and groupings. */
  collection: CollectionDefinition<TRecord>
  /**
   * Groups already prepared by the consumer, instead of those projected from
   * `collection`.
   */
  groups?: readonly CollectionGroup<TRecord>[]
  /** Controlled ids of the collapsed groups. */
  collapsedGroupIds?: readonly string[]
  /**
   * An empty group starts collapsed. A manual choice wins, and an untouched
   * group reopens when it gets items.
   *
   * Ignored when `collapsedGroupIds` is passed: the array is the authority.
   */
  collapseEmptyGroups?: boolean
  /** Initial collapsed groups when uncontrolled. */
  defaultCollapsedGroupIds?: readonly string[]
  /** Draws a divider between the rows. */
  separated?: boolean
  /** Text, or a function of the group, shown in an empty group. */
  emptyGroupLabel?: ReactNode | ((group: CollectionGroup<TRecord>) => ReactNode)
  /** Shown in the empty block of an empty flat list. */
  emptyMessage?: ReactNode
  /** Header actions of a group. */
  getGroupActions?: (group: CollectionGroup<TRecord>) => ListGroupActions | undefined
  /** Accessible name of the group collapse button. */
  getGroupToggleLabel?: (group: string, collapsed: boolean) => string
  /** A ready header; wins over `columns`. */
  header?: ReactNode
  /** Header columns. The first one without `className` takes `min-w-80 flex-1`. */
  columns?: readonly ListViewColumn[]
  /** Renders a selection checkbox in the header, before the first column. */
  selection?: ListViewHeaderSelectProps
  /** `null` reads the collection as a flat list, with no group header or collapse. */
  grouping: CollectionGroupingId | null
  /** Renders skeleton rows instead of the records. */
  loading?: boolean
  /** Shape of the skeleton row, to match the loaded row. */
  loadingAnatomy?: ListRowSkeletonAnatomy
  /** Skeletons per group, or for the whole list when there is no grouping. */
  loadingCount?: number
  /** Accessible name of the skeleton rows. */
  loadingLabel?: string
  /** Called with the effective collapsed group ids. */
  onCollapsedGroupIdsChange?: (groupIds: readonly string[]) => void
  /** Replaces the group title. */
  renderGroupTitle?: (group: CollectionGroup<TRecord>) => ReactNode
  /** Returns the row of a record, usually built from the `ListRow` parts. */
  renderRecord: (record: TRecord) => ReactNode
}

/**
 * A flat or grouped list of one collection. Controlled: the consumer passes
 * the collection, the grouping and `renderRecord`.
 */
export function ListView<TRecord>({
  collection,
  groups: preparedGroups,
  collapsedGroupIds: controlledCollapsedGroupIds,
  collapseEmptyGroups = false,
  defaultCollapsedGroupIds = [],
  separated = false,
  emptyGroupLabel = 'No items in this group.',
  emptyMessage = 'No items to show.',
  getGroupActions,
  getGroupToggleLabel,
  columns,
  grouping,
  header: headerProp,
  loading = false,
  loadingAnatomy,
  loadingCount = 1,
  loadingLabel,
  onCollapsedGroupIdsChange,
  renderGroupTitle,
  renderRecord,
  selection,
}: ListViewProps<TRecord>) {
  const [choices, setChoices] = useState<Readonly<Record<string, boolean>>>(() =>
    Object.fromEntries(defaultCollapsedGroupIds.map((groupId) => [groupId, true])),
  )
  const groups = useMemo(
    () => preparedGroups ?? (grouping === null ? [] : projectCollection(collection, grouping)),
    [collection, grouping, preparedGroups],
  )

  const resolveCollapsed = (group: CollectionGroup<TRecord>, choice: boolean | undefined) =>
    choice ?? (collapseEmptyGroups && group.count === 0 && !loading)

  const isCollapsed = (group: CollectionGroup<TRecord>) =>
    controlledCollapsedGroupIds
      ? controlledCollapsedGroupIds.includes(group.id)
      : resolveCollapsed(group, choices[group.id])

  const setGroupCollapsed = (groupId: string, collapsed: boolean) => {
    if (controlledCollapsedGroupIds) {
      onCollapsedGroupIdsChange?.(
        collapsed
          ? [...controlledCollapsedGroupIds.filter((id) => id !== groupId), groupId]
          : controlledCollapsedGroupIds.filter((id) => id !== groupId),
      )
      return
    }

    const nextChoices = { ...choices, [groupId]: collapsed }
    setChoices(nextChoices)
    onCollapsedGroupIdsChange?.(
      groups.filter((group) => resolveCollapsed(group, nextChoices[group.id])).map((group) => group.id),
    )
  }

  const header =
    headerProp ??
    (columns?.length ? (
      <ListViewHeader>
        {selection ? <ListViewHeaderSelect {...selection} /> : null}
        {columns.map(({ id, label, className, ...cell }, index) => (
          <ListViewHeaderCell className={className ?? (index === 0 ? 'min-w-80 flex-1' : undefined)} key={id} {...cell}>
            {label}
          </ListViewHeaderCell>
        ))}
      </ListViewHeader>
    ) : null)

  const scrollAreaRef = useRef<HTMLDivElement>(null)
  useScrollbarInsets(scrollAreaRef, '[data-slot="list-view-header"]', '', false)

  return (
    <ScrollArea
      aria-busy={loading ? 'true' : undefined}
      className="min-w-0 flex-1 rounded-lg border border-border/80 bg-card/40 shadow-black/5"
      data-collection-grouping={grouping ?? undefined}
      data-slot="list-view"
      ref={scrollAreaRef}
      verticalScrollbarProps={{ style: scrollbarInsetStyle }}
      viewportProps={{
        className:
          'mask-b-from-[calc(100%-min(var(--fade-size),var(--scroll-area-overflow-y-end)))] [--fade-size:1.5rem]',
      }}
    >
      {header ? (
        <div
          className="sticky top-0 z-30 border-b bg-[color-mix(in_srgb,var(--card),var(--color-black)_2%)] dark:bg-[color-mix(in_srgb,var(--card),var(--color-white)_2%)]"
          data-slot="list-view-header"
        >
          {header}
        </div>
      ) : null}
      <div className="flex flex-col gap-1 p-1" data-slot="list-view-body">
        {grouping === null && preparedGroups === undefined ? (
          <ListRowHeadingLevelContext.Provider value={2}>
            <div className="flex flex-col gap-0.5" data-slot="list-view-items">
              {loading ? (
                skeletonKeys('loading', loadingCount).map((skeletonKey) => (
                  <ListRowSkeleton
                    key={skeletonKey}
                    {...loadingAnatomy}
                    {...(loadingLabel ? { label: loadingLabel } : {})}
                  />
                ))
              ) : collection.records.length ? (
                collection.records.map((record, position) => (
                  <Fragment key={collection.getKey(record)}>
                    {separated && position > 0 ? <Separator className="bg-border/40" /> : null}
                    <ListViewItem record={record} renderRecord={renderRecord} />
                  </Fragment>
                ))
              ) : (
                <Empty>
                  <EmptyDescription>{emptyMessage}</EmptyDescription>
                </Empty>
              )}
            </div>
          </ListRowHeadingLevelContext.Provider>
        ) : (
          groups.map((group) => {
            const actions = getGroupActions?.(group)

            return (
              <ListGroup
                collapsed={isCollapsed(group)}
                separated={separated}
                emptyGroupLabel={typeof emptyGroupLabel === 'function' ? emptyGroupLabel(group) : emptyGroupLabel}
                {...(getGroupToggleLabel ? { getGroupToggleLabel } : {})}
                getKey={collection.getKey}
                stickyBelowHeader={Boolean(header)}
                group={group}
                key={group.id}
                loading={loading}
                {...(loadingAnatomy ? { loadingAnatomy } : {})}
                loadingCount={loadingCount}
                onCollapsedChange={(collapsed) => setGroupCollapsed(group.id, collapsed)}
                {...(renderGroupTitle ? { renderGroupTitle } : {})}
                renderRecord={renderRecord}
                {...(loadingLabel ? { loadingLabel } : {})}
                {...(actions ? { actions } : {})}
              />
            )
          })
        )}
      </div>
    </ScrollArea>
  )
}
