'use client'

import type { ExpandedState } from '@tanstack/react-table'
import { defaultDateLocale, resolveTimeZone } from '@tc96/ui/helpers/date'
import { cn } from '@tc96/ui/lib/cn'
import { type ReactNode, useDeferredValue, useMemo, useState } from 'react'
import type { CalendarRecordRenderContext } from '../../../calendar/types'
import {
  resolveViewSettingsIcon,
  type ViewSettingsIconMap,
} from '../../../collection-toolbar/view-settings/components/view-settings-icons'
import type { DataGridTable } from '../../../data-grid/lib/data-grid-features'
import type { DataTableRowDragAnnouncements } from '../../../data-table/data-table-types'
import { useDataTable } from '../../../data-table/use-data-table'
import type { KanbanColumnData } from '../../../kanban/types'
import { SelectionActions, type SelectionActionsProp } from '../../../layout-shared/components/selection-actions'
import { useLatestCallback } from '../../../layout-shared/hooks/use-latest-callback'
import { projectCollection } from '../../../layout-shared/lib/project-collection'
import {
  ListViewHeader,
  ListViewHeaderSelect,
  type ListViewHeaderSelectProps,
} from '../../../list-view/components/list-view-header'
import { type CollectionRow, createCollectionColumns, recordField } from '../../components/collection-columns'
import { CollectionError } from '../../components/collection-error'
import { CollectionFooter } from '../../components/collection-footer'
import { CollectionKanbanFields } from '../../components/collection-kanban-fields'
import { CollectionKanbanSubRecords } from '../../components/collection-kanban-sub-records'
import { CollectionListFields, collectionListColumns } from '../../components/collection-list-fields'
import { CollectionRowMenu } from '../../components/collection-row-menu'
import { CollectionSelectionBar } from '../../components/collection-selection-bar'
import {
  CollectionSubRecordCreateDialog,
  type CollectionSubRecordDraft,
  type CollectionSubRecordFieldRenderer,
} from '../../components/collection-sub-record-create-dialog'
import { CollectionHeaderToolbar } from '../../components/collection-toolbar'
import { useCollectionState } from '../../hooks/use-collection-state'
import { collectionGroupings } from '../../lib/collection-groupings'
import { collectionGroupLabels } from '../../lib/group-labels'
import { headerSortChange } from '../../lib/header-sort'
import { isAllowedBy } from '../../lib/is-allowed-by'
import { kanbanGroupBy } from '../../lib/kanban-group-by'
import { resolveCollectionColumns } from '../../lib/resolve-collection-columns'
import { resolveCollectionSettings } from '../../lib/resolve-collection-settings'
import { formatCollectionText, resolveCollectionTexts } from '../../lib/resolve-collection-texts'
import { resolveCollectionToolbar } from '../../lib/resolve-collection-toolbar'
import { resolveKanbanFields, resolveListFields, visibleListFields } from '../../lib/resolve-layout-fields'
import { type CollectionRowAction, collectionHasRowActions, resolveCollectionRowActions } from '../../lib/row-actions'
import { CollectionProvider } from '../../store/collection-provider'
import type { CollectionRecords } from '../../types/collection'
import type { CollectionDefinition, CollectionTexts } from '../../types/definition'
import type {
  CollectionCalendarRecordProps,
  CollectionCatalogsOf,
  CollectionCell,
  CollectionIcon,
  CollectionKanbanGroupProps,
  CollectionProps,
  CollectionRecordRenderer,
  CollectionRun,
  CollectionSlot,
  CollectionSlotProps,
  CollectionTableGroupProps,
} from '../../types/parts'
import type { CollectionAction, CollectionChangeOf, CollectionState } from '../../types/state'
import { CollectionFrame, CollectionFrameBody, CollectionFrameHeader } from '../collection-frame'
import {
  type CollectionCalendarViewProps,
  type CollectionKanbanCardMove,
  CollectionLayoutOutlet,
} from '../collection-layout-outlet'

interface LooseListHeader {
  readonly selection?: Pick<ListViewHeaderSelectProps, 'inset' | 'mediaSize' | 'overlay'>
}

interface LooseParts<D, TOptions> {
  cells: Readonly<Record<string, CollectionCell<D, TOptions> | undefined>>
  icons?: Readonly<Record<string, CollectionIcon | undefined>>
  listHeader?: LooseListHeader | ((groupBy: string | null) => LooseListHeader)
  options?: TOptions
  records?: {
    readonly calendar?: (props: CollectionCalendarRecordProps<D, TOptions>) => ReactNode | Promise<ReactNode>
    readonly gallery?: CollectionRecordRenderer<D, TOptions>
    readonly kanban?: CollectionRecordRenderer<D, TOptions>
    readonly list?: CollectionRecordRenderer<D, TOptions>
  }
  slots?: {
    readonly [S in CollectionSlot]?: (props: CollectionSlotProps<D, TOptions>) => ReactNode | Promise<ReactNode>
  } & {
    readonly kanbanGroup?: (props: CollectionKanbanGroupProps<D, TOptions>) => ReactNode | Promise<ReactNode>
    readonly tableGroup?: (props: CollectionTableGroupProps<D, TOptions>) => ReactNode | Promise<ReactNode>
  }
}

interface TableGroupCellContext<TRow> {
  readonly column: { readonly id: string }
  readonly group: string
  readonly rows: readonly { readonly original: TRow }[]
}

type AddedActionHandlers = Readonly<Record<string, ((run: CollectionRun) => void) | undefined>>

const noIcons: Readonly<Record<string, CollectionIcon | undefined>> = {}

const tableOptions = {
  enableColumnPinning: false,
  enableHiding: false,
  manualSorting: true,
}

const recordTreeOptions = { ...tableOptions, enableSubRowSelection: false }

const selectableTreeOptions = {
  ...recordTreeOptions,
  enableRowSelection: (row: { readonly depth: number }) => row.depth === 0,
}

const noSubRows = () => undefined

function toggledId(
  before: readonly string[],
  next: readonly string[],
): { readonly added: boolean; readonly id: string } | undefined {
  const added = next.find((id) => !before.includes(id))
  const removed = before.find((id) => !next.includes(id))
  const id = added ?? removed
  return id === undefined ? undefined : { added: added !== undefined, id }
}

/** One collection screen from a definition and a parts map: the frame, the toolbar with the view switcher, the display menu and the create control, the layout in `state.layout`, the row menu, the selection bar, the pagination and the loading, empty and error states. It fetches, filters, sorts, paginates and persists nothing: each gesture reports one state change through `onStateChange` and at most one request through `onAction`. It draws the `datatable`, `datagrid`, `list`, `gallery`, `kanban` and `calendar` layouts, the two tables from `parts.cells` at `state.density` and the other four through `parts.records`, groups the list and the kanban by `state.groupBy`, and offers the declared ones as tabs of the display menu; a kanban drop reports one `move` action and a calendar drop one `reschedule` event, and neither moves the record itself. A cell edit reports one `edit` action; the draft and the error it leaves are fields of the records the consumer passes back. */
export function Collection<const D extends CollectionDefinition, TOptions = undefined>(
  props: CollectionProps<D, TOptions>,
): ReactNode {
  const {
    actionState,
    catalogs,
    catalogsLoading,
    className,
    counts,
    defaultState,
    definition,
    error = false,
    filtered = false,
    locale = defaultDateLocale,
    onAction,
    onStateChange,
    pageCount,
    pending = false,
    records,
    savedViewModified = false,
    savedViews,
    savedViewsLoading = false,
    savedViewsPending = false,
    slots,
    state: controlledState,
    timeZone,
    total,
  } = props
  const {
    cells,
    icons: partIcons,
    listHeader: listHeaderPart,
    options,
    records: recordParts,
    slots: partSlots,
  } = props.parts as unknown as LooseParts<D, TOptions>
  const {
    actions: handlers,
    calendar,
    pageSize,
  } = props as unknown as {
    actions?: AddedActionHandlers
    pageSize?: number
    calendar?: Omit<CollectionCalendarViewProps<CollectionRow<D>>, 'renderRecord'>
  }

  const { apply, state } = useCollectionState<D>({
    defaultState,
    definition,
    onStateChange,
    state: controlledState,
  })
  const current = state as unknown as CollectionState
  const icons = partIcons ?? noIcons
  const catalogMap = useMemo(() => catalogs ?? ({} as CollectionCatalogsOf<D>), [catalogs])

  const texts = useMemo(() => resolveCollectionTexts(definition, locale), [definition, locale])
  const resolved: CollectionTexts = texts
  const descriptions = useMemo(() => resolveCollectionColumns(definition), [definition])
  const listFields = useMemo(() => resolveListFields(definition), [definition])
  const kanbanFields = useMemo(() => resolveKanbanFields(definition), [definition])
  const toolbar = useMemo(() => resolveCollectionToolbar(definition, texts), [definition, texts])
  const settings = useMemo(() => resolveCollectionSettings(definition, texts), [definition, texts])

  const report = useLatestCallback((action: CollectionAction<D>) => onAction?.(action))

  const keyField = definition.record.key
  const labelField = definition.record.label
  const stickyWhen = definition.record.stickyWhen
  const rows = useMemo(() => [...records] as CollectionRow<D>[], [records])

  const runRowAction = useLatestCallback((action: CollectionRowAction<D>, id: string, choice?: string) => {
    if (action.added) {
      handlers?.[String(action.id)]?.(choice === undefined ? { ids: [id] } : { choice, ids: [id] })
      return
    }
    report({
      action: action.id,
      ...(choice === undefined ? {} : { choice }),
      ids: [id],
      type: 'run',
    } as unknown as CollectionAction<D>)
  })
  const rowMenuOf = useMemo(() => {
    if (!collectionHasRowActions(definition)) return undefined
    return (record: CollectionRow<D>): ReactNode => {
      const actions = resolveCollectionRowActions(
        definition,
        record,
        catalogs,
        actionState === undefined
          ? undefined
          : (action) =>
              actionState({
                action: action as never,
                records: [record],
                scope: 'row',
              }),
      )
      if (actions.length === 0) return null
      const id = String(recordField(record, keyField))
      return (
        <CollectionRowMenu
          actions={actions}
          icons={icons}
          label={formatCollectionText(resolved.recordActions, {
            label: String(recordField(record, labelField)),
          })}
          onRun={(action, choice) => runRowAction(action, id, choice)}
        />
      )
    }
  }, [actionState, catalogs, definition, icons, keyField, labelField, resolved.recordActions, runRowAction])
  const sortByHeader = useLatestCallback((sortId: string) =>
    apply(headerSortChange(definition, current.sort, sortId) as CollectionChangeOf<D>),
  )
  const columns = useMemo(
    () =>
      createCollectionColumns<D, TOptions>({
        catalogs: catalogMap,
        cells,
        definition,
        descriptions,
        icons,
        locale,
        onHeaderSort: sortByHeader,
        options: options as TOptions,
        report,
        rowMenuOf,
        texts,
        timeZone,
      }),
    [
      catalogMap,
      cells,
      definition,
      descriptions,
      icons,
      locale,
      options,
      report,
      rowMenuOf,
      sortByHeader,
      texts,
      timeZone,
    ],
  )
  const sorting = useMemo(() => {
    const sort = current.sort
    const column = sort === null ? undefined : descriptions.find((description) => description.sort === sort.id)
    return sort === null || column === undefined ? [] : [{ desc: sort.direction === 'desc', id: column.id }]
  }, [current.sort, descriptions])

  const onScreenIds = useMemo(
    () => new Set(rows.map((record) => String(recordField(record, keyField)))),
    [keyField, rows],
  )
  const select = (ids: readonly string[]) =>
    apply({
      selectedIds: ids.filter((id) => onScreenIds.has(id)),
      type: 'select',
    })
  const selectRecord = useLatestCallback((id: string, selected: boolean) =>
    select(selected ? [...current.selectedIds, id] : current.selectedIds.filter((selectedId) => selectedId !== id)),
  )
  const rowSelection = useMemo(
    () => Object.fromEntries(current.selectedIds.map((id) => [id, true as const])),
    [current.selectedIds],
  )
  const columnVisibility = useMemo(
    () =>
      Object.fromEntries(
        descriptions.map(({ id }) => [id, (current.visibleColumns as readonly string[]).includes(id)]),
      ),
    [current.visibleColumns, descriptions],
  )
  const subRecordsField = definition.record.subRecords?.field
  const getSubRows = useMemo(
    () =>
      subRecordsField === undefined
        ? undefined
        : (record: CollectionRow<D>) => {
            const list = recordField(record, subRecordsField)
            return Array.isArray(list) && list.length > 0 ? (list as CollectionRow<D>[]) : undefined
          },
    [subRecordsField],
  )
  const expanded = useMemo(
    () => Object.fromEntries(current.expandedIds.map((id) => [id, true as const])),
    [current.expandedIds],
  )
  const changeExpanded = (next: ExpandedState) => {
    if (next === true) return
    const toggled = toggledId(
      current.expandedIds,
      Object.keys(next).filter((id) => next[id]),
    )
    if (toggled === undefined) return
    apply({ expanded: toggled.added, id: toggled.id, type: 'expand' })
  }
  const drawsTree = subRecordsField !== undefined && current.showSubRecords
  const subRecordsOf = drawsTree ? getSubRows : undefined
  const createFields = useMemo(
    () =>
      (definition.record.subRecords?.create?.fields ?? []).map((field) => ({
        id: field.id,
        label: descriptions.find((column) => column.id === field.id)?.label ?? field.id,
      })),
    [definition, descriptions],
  )
  const completedField = definition.record.subRecords?.completed
  const toggleLabelOf = useLatestCallback((record: CollectionRow<D>, expanded: boolean) =>
    formatCollectionText(expanded ? resolved.collapseRecord : resolved.expandRecord, {
      label: String(recordField(record, labelField)),
    }),
  )
  const expandRecord = useLatestCallback((id: string, expanded: boolean) => apply({ expanded, id, type: 'expand' }))
  const changeExpandedIds = (next: readonly string[]) => {
    const toggled = toggledId(current.expandedIds, next)
    if (toggled === undefined) return
    expandRecord(toggled.id, toggled.added)
  }
  const treeOptions = useMemo(
    () =>
      subRecordsField === undefined
        ? tableOptions
        : {
            ...(definition.selection ? selectableTreeOptions : recordTreeOptions),
            // useTable merges new options over the previous ones, so a
            // getSubRows that useDataTable stops passing would stay in place.
            getSubRows: drawsTree ? getSubRows : noSubRows,
          },
    [definition.selection, drawsTree, getSubRows, subRecordsField],
  )
  const { table } = useDataTable<CollectionRow<D>>({
    columnVisibility,
    columns,
    data: rows,
    enableExpanding: drawsTree,
    enableRowSelection: definition.selection === true,
    expanded,
    getRowId: (record) => String(recordField(record, keyField)),
    getSubRows,
    onExpandedChange: changeExpanded,
    onRowSelectionChange: (selection) => select(Object.keys(selection).filter((id) => selection[id])),
    rowSelection,
    sorting,
    tableOptions: treeOptions,
  })

  const groupBy = kanbanGroupBy(definition, current.layout, current.groupBy)
  const groupLabels = useMemo(
    () => (groupBy === null ? null : collectionGroupLabels(definition, groupBy, catalogMap)),
    [catalogMap, groupBy, definition],
  )
  const grouping = groupBy === null ? undefined : definition.groupings?.[groupBy]
  const groupField = grouping?.field
  const collapsedLabels = useMemo(
    () => (groupLabels === null ? undefined : current.collapsedGroupIds.map((id) => groupLabels.labelOf(id))),
    [current.collapsedGroupIds, groupLabels],
  )
  const changeCollapsedGroups = (next: readonly string[]) => {
    if (groupLabels === null || collapsedLabels === undefined) return
    const toggled = toggledId(collapsedLabels, next)
    if (toggled === undefined) return
    apply({
      collapsed: toggled.added,
      groupId: groupLabels.idOf(toggled.id) ?? toggled.id,
      type: 'collapseGroup',
    })
  }
  const groupIdPrefix = `${groupBy}:`
  const collapsedGroupIds = useMemo(
    () => current.collapsedGroupIds.map((id) => `${groupIdPrefix}${id}`),
    [current.collapsedGroupIds, groupIdPrefix],
  )
  const changeCollapsedGroupIds = (next: readonly string[]) => {
    const toggled = toggledId(
      listCollapsedGroupIds.map((id) => id.slice(groupIdPrefix.length)),
      next.map((id) => id.slice(groupIdPrefix.length)),
    )
    if (toggled === undefined) return
    apply({
      collapsed: toggled.added,
      groupId: toggled.id,
      type: 'collapseGroup',
    })
  }
  const getGroupToggleLabel = (group: string, collapsed: boolean) =>
    formatCollectionText(collapsed ? resolved.expandGroup : resolved.collapseGroup, { group })
  const moves =
    onAction !== undefined && grouping?.movable === true
      ? {
          getRecordCanMove: (record: CollectionRow<D>) => isAllowedBy(grouping.moveWhen, record),
          onRecordMove: ({ card, sourceGroup, targetGroup }: CollectionKanbanCardMove<CollectionRow<D>>) => {
            if (sourceGroup.id !== targetGroup.id) {
              onAction({
                groupBy: targetGroup.grouping,
                id: String(recordField(card, keyField)),
                to: targetGroup.value,
                type: 'move',
              } as CollectionAction<D>)
            }
            return false
          },
        }
      : {}
  const reschedules = onAction !== undefined && definition.events?.reschedule !== undefined

  const reorderable =
    definition.reorder === true && onAction !== undefined && current.sort === null && current.groupBy === null
  const recordLabelOf = useLatestCallback((id: string) => {
    const record = rows.find((candidate) => String(recordField(candidate, keyField)) === id)
    return record === undefined ? id : String(recordField(record, labelField))
  })
  const reorderAnnouncements = useMemo<DataTableRowDragAnnouncements | undefined>(() => {
    if (!definition.reorder) return undefined
    const { reorder } = resolved
    return {
      end: ({ canceled, rowCount, rowId, toIndex }) =>
        canceled
          ? formatCollectionText(reorder.cancel, {
              label: recordLabelOf(rowId),
            })
          : formatCollectionText(reorder.drop, {
              label: recordLabelOf(rowId),
              position: toIndex + 1,
              total: rowCount,
            }),
      instructions: reorder.instructions,
      over: ({ overIndex, rowCount, rowId }) =>
        formatCollectionText(reorder.over, {
          label: recordLabelOf(rowId),
          position: overIndex + 1,
          total: rowCount,
        }),
      start: ({ index, rowCount, rowId }) =>
        formatCollectionText(reorder.start, {
          label: recordLabelOf(rowId),
          position: index + 1,
          total: rowCount,
        }),
    }
  }, [definition.reorder, recordLabelOf, resolved])

  const preferences = useMemo(() => ({ groupBy, layout: current.layout }), [current.layout, groupBy])
  const drawnLayout = useDeferredValue(current.layout)
  const selectedIds = useMemo(() => new Set(current.selectedIds), [current.selectedIds])
  const labels = definition.labels as CollectionSlotProps<D, TOptions>['labels']
  const shownListFields = useMemo(
    () => visibleListFields(listFields.fields, current.visibleColumns, groupBy),
    [current.visibleColumns, groupBy, listFields],
  )
  const shownKanbanFields = useMemo(
    () => visibleListFields(kanbanFields, current.visibleColumns, groupBy),
    [current.visibleColumns, groupBy, kanbanFields],
  )
  const cellProps = useMemo(
    () => ({
      catalogs: catalogMap,
      icons,
      labels,
      locale,
      options: options as TOptions,
      report,
      texts,
      timeZone,
    }),
    [catalogMap, icons, labels, locale, options, report, texts, timeZone],
  )
  const [subRecordParent, setSubRecordParent] = useState<CollectionRow<D> | null>(null)
  const subRecordCreationOf = useLatestCallback((record: CollectionRow<D>) => {
    const id = String(recordField(record, keyField))
    const draftOf = (values: Readonly<Record<string, unknown>>) =>
      ({
        ...record,
        ...(subRecordsField === undefined ? {} : { [subRecordsField]: [] }),
        ...values,
      }) as CollectionRow<D>
    const inheritedValues = Object.fromEntries(
      createFields.filter((field) => field.id in record).map((field) => [field.id, recordField(record, field.id)]),
    )
    const onCreate = ({ description, title, values }: CollectionSubRecordDraft) =>
      report({
        ...(description === undefined ? {} : { description }),
        parentId: id,
        title,
        type: 'createSubRecord',
        values: { ...inheritedValues, ...values },
      } as CollectionAction<D>)
    const renderField: CollectionSubRecordFieldRenderer = (fieldId, values, onChange) => {
      const Cell = cells[fieldId]
      return Cell === undefined ? null : (
        <Cell
          {...cellProps}
          record={draftOf(values)}
          report={(action) => {
            if (action.type === 'edit') onChange(action.field, action.value)
          }}
        />
      )
    }
    return {
      id,
      onCreate,
      parentLabel: String(recordField(record, labelField)),
      renderField,
    }
  })
  const renderers = useMemo(() => {
    const cellOf = (record: CollectionRow<D>) => (id: string) => {
      const Cell = cells[id]
      return Cell === undefined ? null : <Cell {...cellProps} record={record} />
    }
    const fieldsOf = {
      kanban: (record: CollectionRow<D>) => (
        <CollectionKanbanFields fields={shownKanbanFields} renderCell={cellOf(record)} />
      ),
      list: (record: CollectionRow<D>, rowMenu: ReactNode) => (
        <CollectionListFields
          fields={shownListFields}
          renderCell={cellOf(record)}
          rowMenu={rowMenuOf === undefined ? undefined : rowMenu}
        />
      ),
    }
    const kanbanSubRecordsOf = (record: CollectionRow<D>, id: string) => {
      const subRecords = subRecordsOf?.(record) ?? []
      const { onCreate, parentLabel, renderField } = subRecordCreationOf(record)
      return (
        <CollectionKanbanSubRecords
          countsCompleted={completedField !== undefined}
          createFields={createFields}
          items={subRecords.map((subRecord) => ({
            completed: completedField !== undefined && recordField(subRecord, completedField) === true,
            id: String(recordField(subRecord, keyField)),
            title: String(recordField(subRecord, labelField)),
          }))}
          label={formatCollectionText(resolved.subRecordsOf, {
            label: parentLabel,
          })}
          onCompletedChange={
            completedField === undefined
              ? undefined
              : (subId, completed) =>
                  report({
                    field: completedField,
                    id: subId,
                    type: 'edit',
                    value: completed,
                  } as CollectionAction<D>)
          }
          onCreate={onCreate}
          onOpen={(subId) => report({ id: subId, type: 'open' })}
          onQuickCreate={(title, completed) =>
            report({
              completed,
              parentId: id,
              title,
              type: 'createSubRecord',
            } as CollectionAction<D>)
          }
          parentLabel={parentLabel}
          renderField={renderField}
          texts={resolved}
        />
      )
    }
    const renderWith =
      (Part: CollectionRecordRenderer<D, TOptions>, fieldsLayout?: keyof typeof fieldsOf) =>
      (record: CollectionRow<D>, segment?: CalendarRecordRenderContext): ReactNode => {
        const id = String(recordField(record, keyField))
        const rowMenu = rowMenuOf?.(record) ?? null
        return (
          <Part
            {...(segment === undefined ? {} : { segment })}
            {...(fieldsLayout === undefined ? {} : { fields: fieldsOf[fieldsLayout](record, rowMenu) })}
            catalogs={catalogMap}
            groupBy={groupBy}
            icons={icons}
            labels={labels}
            locale={locale}
            options={options as TOptions}
            record={record}
            report={report}
            rowMenu={rowMenu}
            selectable={onScreenIds.has(id)}
            selected={selectedIds.has(id)}
            {...(fieldsLayout === 'kanban' && subRecordsOf !== undefined
              ? { subRecords: kanbanSubRecordsOf(record, id) }
              : {})}
            {...(definition.selection
              ? {
                  onSelectedChange: (selected: boolean) => selectRecord(id, selected),
                }
              : {})}
            texts={texts}
            timeZone={timeZone}
            visibleColumns={current.visibleColumns}
          />
        )
      }
    const calendarPart = recordParts?.calendar as CollectionRecordRenderer<D, TOptions> | undefined
    return {
      calendar: calendarPart && renderWith(calendarPart),
      gallery: recordParts?.gallery && renderWith(recordParts.gallery),
      kanban: recordParts?.kanban && renderWith(recordParts.kanban, 'kanban'),
      list: recordParts?.list && renderWith(recordParts.list, 'list'),
    }
  }, [
    catalogMap,
    cells,
    completedField,
    createFields,
    current.visibleColumns,
    definition.selection,
    groupBy,
    icons,
    keyField,
    labelField,
    labels,
    locale,
    onScreenIds,
    options,
    recordParts,
    report,
    rowMenuOf,
    selectRecord,
    selectedIds,
    shownKanbanFields,
    shownListFields,
    subRecordsOf,
    resolved,
    texts,
    timeZone,
    cellProps,
    subRecordCreationOf,
  ])
  const collection = useMemo<CollectionRecords<CollectionRow<D>>>(
    () => ({
      getKey: (record) => String(recordField(record, keyField)),
      getLabel: (record) => String(recordField(record, labelField)),
      groupings: collectionGroupings<D, CollectionRow<D>>(definition, catalogMap, resolved.noGroupValue, locale, icons),
      loadingLabel: resolved.loading,
      records: rows,
    }),
    [catalogMap, definition, icons, keyField, labelField, locale, resolved.loading, resolved.noGroupValue, rows],
  )

  const listCollapsedGroupIds = useMemo(() => {
    if (
      pending ||
      current.layout !== 'list' ||
      groupBy === null ||
      !collection.groupings.some(({ id }) => id === groupBy)
    )
      return collapsedGroupIds
    const empty = projectCollection(collection, groupBy)
      .filter(({ count }) => count === 0)
      .map(({ id }) => id)
    return [...new Set([...collapsedGroupIds, ...empty])]
  }, [collapsedGroupIds, collection, current.layout, groupBy, pending])

  const slotProps: CollectionSlotProps<D, TOptions> = {
    pending,
    catalogs: catalogMap,
    icons,
    labels,
    locale,
    options: options as TOptions,
    records,
    report,
    state,
    texts,
    timeZone,
  }
  const KanbanGroup = partSlots?.kanbanGroup
  const renderKanbanGroup =
    KanbanGroup === undefined || groupBy === null || groupLabels === null
      ? undefined
      : (column: KanbanColumnData<CollectionRow<D>>) => {
          const optionId = column.id.slice(groupIdPrefix.length)
          const value = optionId === 'unassigned' && !groupLabels.optionIds.includes(optionId) ? null : optionId
          return (
            <KanbanGroup
              {...slotProps}
              group={{
                groupBy: groupBy as CollectionKanbanGroupProps<D, TOptions>['group']['groupBy'],
                label: column.title,
                records: column.cards,
                value,
              }}
            />
          )
        }
  const TableGroup = partSlots?.tableGroup
  const renderTableGroupCell =
    TableGroup === undefined || groupBy === null || groupField === undefined
      ? undefined
      : ({ column, group, rows: groupRows }: TableGroupCellContext<CollectionRow<D>>) => {
          if (!descriptions.some(({ id }) => id === column.id)) return null
          const groupRecords = groupRows.map((row) => row.original)
          const first = groupRecords[0]
          return (
            <TableGroup
              {...slotProps}
              column={column.id as CollectionTableGroupProps<D, TOptions>['column']}
              group={{
                groupBy: groupBy as CollectionTableGroupProps<D, TOptions>['group']['groupBy'],
                label: group,
                records: groupRecords,
                value:
                  first === undefined ? (groupLabels?.idOf(group) ?? group) : String(recordField(first, groupField)),
              }}
            />
          )
        }
  const renderSlot = (name: CollectionSlot): ReactNode => {
    const Part = partSlots?.[name]
    const extra = slots?.[name]
    if (Part === undefined && extra == null) return null
    return (
      <>
        {Part === undefined ? null : <Part {...slotProps} />}
        {extra}
      </>
    )
  }

  const selectionBar: SelectionActionsProp<CollectionRow<D>> | undefined = definition.selection
    ? ({ clearSelection, selectedRows }) => (
        <CollectionSelectionBar
          actionState={actionState}
          catalogs={catalogMap}
          definition={definition}
          handlers={handlers}
          icons={icons}
          locale={locale}
          onAction={report}
          onChange={apply}
          onClearSelection={clearSelection}
          onCreateSubRecord={
            definition.record.subRecords?.create === undefined
              ? undefined
              : (record) => setSubRecordParent(record as CollectionRow<D>)
          }
          records={records}
          reloading={pending && records.length > 0}
          selectedRows={selectedRows}
          state={state}
          texts={texts}
        />
      )
    : undefined

  const allSelected = table.getIsAllPageRowsSelected()
  const listHeaderOf = typeof listHeaderPart === 'function' ? listHeaderPart(groupBy) : listHeaderPart
  const selectable = Boolean(definition.selection)
  const listSelection: ListViewHeaderSelectProps | undefined = definition.selection
    ? {
        ...listHeaderOf?.selection,
        'aria-label': resolved.selectAll,
        checked: allSelected,
        disabled: rows.length === 0,
        indeterminate: table.getIsSomePageRowsSelected() && !allSelected,
        onCheckedChange: (checked) => table.toggleAllPageRowsSelected(checked === true),
      }
    : undefined
  const listColumns =
    listFields.declared && listFields.title !== undefined
      ? collectionListColumns({
          actionsLabel: resolved.actions,
          fields: shownListFields,
          iconOf: (id) => {
            const Icon = resolveViewSettingsIcon(
              descriptions.find((description) => description.id === id)?.icon,
              icons as unknown as ViewSettingsIconMap,
            )
            return Icon === undefined ? undefined : <Icon aria-hidden="true" className="size-4 shrink-0" />
          },
          rowActions: rowMenuOf !== undefined,
          title: listFields.title,
        })
      : undefined
  const listHeader =
    listColumns === undefined && listSelection ? (
      <ListViewHeader>
        <ListViewHeaderSelect {...listSelection} />
      </ListViewHeader>
    ) : undefined

  const emptyMessage = filtered ? resolved.emptyFiltered : resolved.empty
  const tableLayout = {
    'aria-label': resolved.title,
    collapsedGroupIds: collapsedLabels,
    density: current.density,
    emptyMessage,
    getGroupIcon:
      groupLabels === null
        ? undefined
        : (label: string) => {
            const iconKey = groupLabels.iconOf(groupLabels.idOf(label) ?? label)
            const Icon = iconKey === undefined ? undefined : icons[iconKey]
            return Icon === undefined ? undefined : <Icon aria-hidden="true" />
          },
    getGroupToggleLabel,
    getRowGroup:
      groupLabels === null || groupField === undefined
        ? undefined
        : (record: CollectionRow<D>) => {
            const value = recordField(record, groupField)
            return value == null || !onScreenIds.has(String(recordField(record, keyField)))
              ? null
              : groupLabels.labelOf(String(value))
          },
    loadingLabel: resolved.loading,
    onCollapsedGroupIdsChange: groupLabels === null ? undefined : changeCollapsedGroups,
    renderGroupCell: renderTableGroupCell,
    selectionActions: selectionBar,
  }
  const named = resolved.title === undefined ? {} : { 'aria-label': resolved.title, role: 'region' }

  const subRecordCreation = subRecordParent === null ? null : subRecordCreationOf(subRecordParent)

  return (
    <CollectionFrame className={cn('h-full gap-4', className)} {...named}>
      <CollectionFrameHeader className="gap-4">
        <CollectionHeaderToolbar
          catalogs={catalogMap}
          catalogsLoading={catalogsLoading}
          center={renderSlot('toolbarCenter')}
          pending={pending}
          counts={counts}
          definition={definition}
          description={toolbar}
          end={renderSlot('toolbarEnd')}
          icons={icons}
          leading={renderSlot('toolbarLeft')}
          locale={locale}
          onAction={report}
          onChange={apply}
          savedViewModified={savedViewModified}
          savedViews={savedViews}
          savedViewsLoading={savedViewsLoading}
          savedViewsPending={savedViewsPending}
          settings={settings}
          start={renderSlot('toolbarStart')}
          state={state}
          texts={texts}
        />
        {renderSlot('beforeRecords')}
      </CollectionFrameHeader>
      <CollectionFrameBody scroll={drawnLayout !== 'kanban'}>
        {error ? (
          <CollectionError onRetry={() => report({ type: 'retry' })} texts={resolved} />
        ) : (
          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3" data-slot="collection-content">
            <CollectionProvider collection={collection} preferences={preferences}>
              <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
                <CollectionLayoutOutlet
                  collection={collection}
                  datagrid={{
                    ...tableLayout,
                    table: table as unknown as DataGridTable<CollectionRow<D>>,
                  }}
                  datatable={{
                    ...tableLayout,
                    getRowCanOpen: (row) => isAllowedBy(definition.record.openWhen, row.original),
                    getRowSticky: stickyWhen ? (record) => isAllowedBy(stickyWhen, record) : undefined,
                    getRowOpenLabel: (row) =>
                      formatCollectionText(resolved.openRecord, {
                        label: String(recordField(row.original, labelField)),
                      }),
                    onRowMove: reorderable
                      ? ({ fromIndex, overRowId, rowId, toIndex }) =>
                          onAction?.({
                            fromIndex,
                            id: rowId,
                            overId: overRowId,
                            toIndex,
                            type: 'reorder',
                          } as CollectionAction<D>)
                      : undefined,
                    onRowOpen: onAction
                      ? (row) =>
                          onAction({
                            id: String(recordField(row.original, keyField)),
                            type: 'open',
                          })
                      : undefined,
                    rowDragAnnouncements: reorderAnnouncements,
                    table,
                  }}
                  calendar={
                    calendar && renderers.calendar
                      ? {
                          ...calendar,
                          loadingLabel: resolved.loading,
                          locale,
                          onRecordReschedule: reschedules
                            ? (change) => {
                                onAction({
                                  event: 'reschedule',
                                  payload: change,
                                  type: 'event',
                                } as CollectionAction<D>)
                                return false
                              }
                            : undefined,
                          renderRecord: renderers.calendar,
                          timeZone: resolveTimeZone(timeZone),
                        }
                      : undefined
                  }
                  emptyMessage={emptyMessage}
                  kanban={{
                    emptyGroupLabel: resolved.emptyColumn,
                    ...moves,
                    ...(renderKanbanGroup === undefined ? {} : { renderHeaderActions: renderKanbanGroup }),
                  }}
                  list={{
                    collapsedGroupIds: listCollapsedGroupIds,
                    emptyGroupLabel: resolved.emptyGroup,
                    getGroupToggleLabel,
                    ...(listHeader === undefined ? {} : { header: listHeader }),
                    ...(listColumns === undefined
                      ? {}
                      : {
                          columns: listColumns,
                          loadingAnatomy: {
                            action: false,
                            fields: shownListFields.map(({ size, width }) => ({
                              className: width,
                              width: width === undefined ? size : undefined,
                            })),
                            lines: 1 as const,
                            media: selectable ? ('checkbox' as const) : ('none' as const),
                            pills: 0,
                          },
                        }),
                    ...(listColumns === undefined || listSelection === undefined ? {} : { selection: listSelection }),
                    onCollapsedGroupIdsChange: changeCollapsedGroupIds,
                    ...(subRecordsOf === undefined
                      ? {}
                      : {
                          expandedIds: current.expandedIds,
                          getExpandToggleLabel: toggleLabelOf,
                          getSubRecords: subRecordsOf,
                          onExpandedIdsChange: changeExpandedIds,
                        }),
                  }}
                  loading={pending}
                  renderGalleryRecord={renderers.gallery}
                  renderKanbanRecord={renderers.kanban}
                  renderListRecord={renderers.list}
                />
                {drawnLayout === 'datatable' || drawnLayout === 'datagrid' ? null : (
                  <SelectionActions selectionActions={selectionBar} slot="collection-selection-actions" table={table} />
                )}
              </div>
              <CollectionFooter
                definition={definition}
                onChange={apply}
                page={current.page}
                pageCount={drawnLayout === 'kanban' || drawnLayout === 'calendar' ? undefined : pageCount}
                pageSize={current.pageSize ?? pageSize}
                slot={renderSlot('footer')}
                texts={texts}
                total={total}
              />
            </CollectionProvider>
          </div>
        )}
      </CollectionFrameBody>
      {subRecordCreation === null ? null : (
        <CollectionSubRecordCreateDialog
          createFields={createFields}
          onCreate={(draft) => {
            subRecordCreation.onCreate(draft)
            apply({ cause: 'action', selectedIds: [], type: 'select' })
          }}
          onOpenChange={(open) => {
            if (!open) setSubRecordParent(null)
          }}
          open
          parentLabel={subRecordCreation.parentLabel}
          renderField={subRecordCreation.renderField}
          texts={resolved}
        />
      )}
    </CollectionFrame>
  )
}
