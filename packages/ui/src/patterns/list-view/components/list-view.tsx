'use client'

import { Empty, EmptyDescription } from '@tc96/ui/empty'
import { ptBRVocabularyLabels, viewStatusLabels } from '@tc96/ui/lib/vocabulary'
import { ScrollArea } from '@tc96/ui/scroll-area'
import { Separator } from '@tc96/ui/separator'
import { cn } from '@tc96/ui/lib/cn'
import { Fragment, type ReactNode, useCallback, useMemo, useRef, useState } from 'react'
import { useLoadingRowCount } from '../../layout-shared/hooks/use-loading-row-count'
import { scrollbarInsetStyle, useScrollbarInsets } from '../../layout-shared/hooks/use-scrollbar-insets'
import { collectionHeaderSurfaceClass } from '../../layout-shared/lib/collection-header'
import { projectCollection } from '../../layout-shared/lib/project-collection'
import { DEFAULT_LOADING_ROWS, skeletonKeys } from '../../layout-shared/lib/skeleton-keys'
import type {
  CollectionGroup,
  CollectionGroupingId,
  CollectionRecords,
} from '../../layout-shared/types/collection-records'
import type { CollectionViewStatusProps } from '../../layout-shared/types/view-status'
import { ListGroup, type ListGroupActions } from './list-group'
import { ListRowHeadingLevelContext } from './list-row'
import { ListRowSkeleton, type ListRowSkeletonAnatomy } from './list-row-skeleton'
import {
  type ListViewColumn,
  ListViewColumnsHeader,
  type ListViewHeaderSelectProps,
  listViewIconStart,
  listViewLabelStart,
} from './list-view-header'
import { ListViewItem, type ListViewTree, ListViewTreeContext } from './list-view-item'

export type { ListViewColumn }

/** Props of `ListView`. */
export interface ListViewProps<TRecord> extends CollectionViewStatusProps<ListRowSkeletonAnatomy> {
  /** The collection definition with its records and groupings. */
  collection: CollectionRecords<TRecord>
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
  /** Called with the effective collapsed group ids. */
  onCollapsedGroupIdsChange?: (groupIds: readonly string[]) => void
  /** Replaces the group title. */
  renderGroupTitle?: (group: CollectionGroup<TRecord>) => ReactNode
  /** Returns the row of a record, usually built from the `ListRow` parts. */
  renderRecord: (record: TRecord) => ReactNode
  /**
   * The sub-records of a record, drawn through `renderRecord` right under it
   * while it is expanded, at any depth. A row shows its toggle only where it
   * places `ListRowExpandToggle`. Sub-records are not counted in the group.
   */
  getSubRecords?: (record: TRecord) => readonly TRecord[] | undefined
  /** Controlled keys of the expanded records. */
  expandedIds?: readonly string[]
  /** Initial expanded records when uncontrolled; every record starts collapsed by default. */
  defaultExpandedIds?: readonly string[]
  /** Called with the next expanded keys when a toggle is pressed. */
  onExpandedIdsChange?: (ids: readonly string[]) => void
  /** Accessible name of the expand toggle. Defaults to the pt-BR `Expandir {label}` and `Recolher {label}` with the record label. */
  getExpandToggleLabel?: (record: TRecord, expanded: boolean) => string
}

const { collapseRecord, expandRecord } = ptBRVocabularyLabels.collection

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
  emptyGroupLabel = viewStatusLabels.emptyGroup,
  emptyMessage = viewStatusLabels.empty,
  getGroupActions,
  getGroupToggleLabel,
  columns,
  grouping,
  header: headerProp,
  loading = false,
  loadingAnatomy,
  loadingCount,
  loadingLabel,
  onCollapsedGroupIdsChange,
  renderGroupTitle,
  renderRecord,
  selection,
  getSubRecords,
  expandedIds: controlledExpandedIds,
  defaultExpandedIds = [],
  onExpandedIdsChange,
  getExpandToggleLabel,
}: ListViewProps<TRecord>) {
  const flatLoadingCount = useLoadingRowCount({
    explicit: loadingCount,
    fallback: DEFAULT_LOADING_ROWS,
    pageSize: undefined,
    rowCount: collection.records.length,
  })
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

  const [ownExpandedIds, setOwnExpandedIds] = useState(defaultExpandedIds)
  const expandedIds = controlledExpandedIds ?? ownExpandedIds
  const setExpanded = useCallback(
    (id: string, expanded: boolean) => {
      const next = expanded
        ? [...expandedIds.filter((expandedId) => expandedId !== id), id]
        : expandedIds.filter((expandedId) => expandedId !== id)
      if (controlledExpandedIds === undefined) setOwnExpandedIds(next)
      onExpandedIdsChange?.(next)
    },
    [controlledExpandedIds, expandedIds, onExpandedIdsChange],
  )
  const { getKey, getLabel } = collection
  const tree = useMemo<ListViewTree | null>(
    () =>
      getSubRecords === undefined
        ? null
        : {
            expandedIds: new Set(expandedIds),
            getKey: getKey as ListViewTree['getKey'],
            getSubRecords: getSubRecords as ListViewTree['getSubRecords'],
            getToggleLabel: (record, expanded) =>
              getExpandToggleLabel?.(record as TRecord, expanded) ??
              (expanded ? collapseRecord : expandRecord).replace('{label}', getLabel(record as TRecord)),
            setExpanded,
          },
    [expandedIds, getExpandToggleLabel, getKey, getLabel, getSubRecords, setExpanded],
  )

  const header =
    headerProp ?? (columns?.length ? <ListViewColumnsHeader columns={columns} selection={selection} /> : null)

  const titleStart =
    headerProp === undefined && columns?.length && selection ? listViewLabelStart(selection) : undefined

  const iconStart = headerProp === undefined && columns?.length && selection ? listViewIconStart(selection) : undefined
  const chevronInset =
    headerProp === undefined && columns?.length && selection
      ? selection.overlay && selection.mediaSize !== undefined
        ? (selection.mediaSize - 16) / 2
        : selection.inset
      : undefined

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
        <div className={cn('sticky top-0 z-30', collectionHeaderSurfaceClass)} data-slot="list-view-header">
          {header}
        </div>
      ) : null}
      <ListViewTreeContext.Provider value={tree}>
        <div className="flex flex-col gap-1 p-1" data-slot="list-view-body">
          {grouping === null && preparedGroups === undefined ? (
            <ListRowHeadingLevelContext.Provider value={2}>
              <div className="flex flex-col gap-0.5" data-slot="list-view-items">
                {loading ? (
                  skeletonKeys('loading', flatLoadingCount).map((skeletonKey) => (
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
                  {...(titleStart === undefined ? {} : { titleStart })}
                  {...(chevronInset === undefined ? {} : { chevronInset })}
                  {...(iconStart === undefined ? {} : { iconStart })}
                  group={group}
                  key={group.id}
                  loading={loading}
                  {...(loadingAnatomy ? { loadingAnatomy } : {})}
                  loadingCount={loadingCount ?? DEFAULT_LOADING_ROWS}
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
      </ListViewTreeContext.Provider>
    </ScrollArea>
  )
}
