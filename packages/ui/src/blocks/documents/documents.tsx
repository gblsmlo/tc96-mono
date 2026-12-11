'use client'

import { ActionBar } from '@tc96/ui/patterns/action-bar/components/action-bar'
import { CollectionPagination } from '@tc96/ui/patterns/collection-pagination/components/collection-pagination'
import { useDataTable } from '@tc96/ui/patterns/data-table/use-data-table'
import { cn } from '@tc96/ui/lib/cn'
import { type ReactNode, useMemo } from 'react'
import { DataCollection, type DataCollectionDefinition } from '../shared/collection/data-collection'
import { DataCollectionFrame } from '../shared/collection/data-collection-frame'
import {
  DataCollectionReloading,
  dataCollectionLoadState,
  disableWhileReloading,
  isDataCollectionReloading,
} from '../shared/collection/data-collection-load-state'
import { DataCollectionListHeader } from '../shared/collection/data-collection-record-parts'
import { DataCollectionViewSwitcher } from '../shared/collection/data-collection-view-switcher'
import { defaultDataCollectionLocale, defaultDataCollectionTimeZone } from '../shared/collection/labels'
import { useControllable, useStableHandler } from '../shared/collection/use-controllable'
import { createDocumentsColumns } from './documents-columns'
import { type DocumentsFieldContext, documentsOpens } from './documents-fields'
import { documentsTypeOf, documentsTypes, documentsViewIcons, documentsViews } from './documents-options'
import { DocumentsPinned } from './documents-pinned'
import { documentsListColumns, renderDocumentsGalleryCard, renderDocumentsListRow } from './documents-records'
import { documentsRowActionsOf } from './documents-row-actions'
import { createDocumentsSelectionActions } from './documents-selection-actions'
import { DocumentsSkeleton } from './documents-skeleton'
import { DocumentsToolbar } from './documents-toolbar'
import { resolveDocumentsLabels } from './labels'
import type {
  DocumentsGroupBy,
  DocumentsMode,
  DocumentsProps,
  DocumentsRecord,
  DocumentsSort,
  DocumentsType,
  DocumentsView,
} from './types'

export {
  documentsModes,
  documentsSorts,
  documentsTypeOf,
  documentsTypes,
  documentsViews,
  documentsViewTypes,
} from './documents-options'

const noPeople: NonNullable<DocumentsProps['people']> = []
const noRecords: DocumentsRecord[] = []
const noTypes: DocumentsType[] = []
const noIds: string[] = []

const viewIcons = Object.fromEntries(
  documentsViews.map((view) => {
    const ViewIcon = documentsViewIcons[view]
    return [view, <ViewIcon aria-hidden="true" key={view} />]
  }),
) as Record<DocumentsView, ReactNode>

/** The one collection block of the documents domain: notes, pages, weblinks and files as a Tabela, a Lista or a Galeria, with views by type, type and Criado por filters, sort, grouping, saved views, a pinned strip, upload progress, row actions, selection with bulk actions and pagination. Composes the shared data collection, `ActionBar`, `CollectionPagination`, the view settings sections, `Card`, `Progress` and `IconFrame`. Controlled: it never uploads, filters, sorts or pages `records`; the app passes the page and handles every callback. */
export function Documents({
  className,
  collapsedGroupIds,
  counts,
  creatorFilter: creatorFilterProp,
  error,
  filtered = false,
  groupBy: groupByProp,
  labels: labelsProp,
  locale = defaultDataCollectionLocale,
  mode: modeProp,
  onBulkDelete,
  onBulkDownload,
  onBulkPinnedChange,
  onCollapsedGroupIdsChange,
  onCreateLink,
  onCreateNote,
  onCreatePage,
  onCreatorFilterChange,
  onDelete,
  onDownload,
  onGroupByChange,
  onModeChange,
  onOpen,
  onPageChange,
  onPinnedChange,
  onRename,
  onRetry,
  onSavedViewCreate,
  onSavedViewDelete,
  onSavedViewDuplicate,
  onSavedViewRename,
  onSavedViewSelect,
  onSavedViewUpdate,
  onSavePreference,
  onSelectedIdsChange,
  onShare,
  onSortChange,
  onTypeFilterChange,
  onUpload,
  onViewChange,
  page: pageProp,
  pageCount,
  pageSize,
  pending,
  people = noPeople,
  pinnedRecords = noRecords,
  records,
  savedViewId,
  savedViewModified,
  savedViews,
  savedViewsLoading,
  savedViewsPending,
  selectedIds: selectedIdsProp,
  sort: sortProp,
  timeZone = defaultDataCollectionTimeZone,
  total,
  typeColors,
  typeFilter: typeFilterProp,
  uploadAccept,
  view: viewProp,
  viewSettingsSchema,
}: Readonly<DocumentsProps>) {
  const labels = useMemo(() => resolveDocumentsLabels(labelsProp), [labelsProp])
  const [mode, setMode] = useControllable<DocumentsMode>(modeProp, 'table', onModeChange)
  const [view, setView] = useControllable<DocumentsView>(viewProp, 'all', onViewChange)
  const [groupBy, setGroupBy] = useControllable<DocumentsGroupBy | null>(groupByProp, null, onGroupByChange)
  const [creatorFilter, setCreatorFilter] = useControllable<string | null>(
    creatorFilterProp,
    null,
    onCreatorFilterChange,
  )
  const [selectedIds, setSelectedIds] = useControllable<string[]>(selectedIdsProp, noIds, onSelectedIdsChange)
  const selectable = Boolean(
    selectedIdsProp || onSelectedIdsChange || onBulkDelete || onBulkDownload || onBulkPinnedChange,
  )
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds])
  const toggleSelected = useStableHandler(
    selectable
      ? (recordId: string, checked: boolean) =>
          setSelectedIds(
            checked
              ? [...selectedIds.filter((id) => id !== recordId), recordId]
              : selectedIds.filter((id) => id !== recordId),
          )
      : undefined,
  )
  const [sort, setSort] = useControllable<DocumentsSort | null>(sortProp, null, onSortChange)
  const [typeFilter, setTypeFilter] = useControllable<DocumentsType[]>(typeFilterProp, noTypes, onTypeFilterChange)
  const [page, setPage] = useControllable(pageProp, 1, onPageChange)

  const openRecord = useStableHandler(onOpen)
  const download = useStableHandler(onDownload)
  const rename = useStableHandler(onRename)
  const changePinned = useStableHandler(onPinnedChange)
  const share = useStableHandler(onShare)
  const remove = useStableHandler(onDelete)

  const context = useMemo<DocumentsFieldContext>(
    () => ({
      labels,
      locale,
      onDelete: remove,
      onDownload: download,
      onOpen: openRecord,
      onPinnedChange: changePinned,
      onRename: rename,
      onSelectedChange: toggleSelected,
      onShare: share,
      people,
      selectedIds: selectedSet,
      timeZone,
      typeColors,
    }),
    [
      changePinned,
      download,
      labels,
      locale,
      openRecord,
      people,
      remove,
      rename,
      selectedSet,
      share,
      timeZone,
      toggleSelected,
      typeColors,
    ],
  )

  const collection = useMemo<DataCollectionDefinition<DocumentsRecord>>(
    () => ({
      getKey: (item) => item.id,
      getLabel: (item) => item.name,
      groupings: [
        {
          getGroupId: (item) => (item.pinned ? 'pinned' : 'recent'),
          id: 'pinned',
          label: labels.groupings.pinned,
          options: [
            { id: 'pinned', label: labels.pinnedGroups.pinned },
            { id: 'recent', label: labels.pinnedGroups.recent },
          ],
        },
        {
          getGroupId: (item) => documentsTypeOf(item),
          id: 'type',
          label: labels.groupings.type,
          options: documentsTypes.map((type) => ({
            id: type,
            label: labels.types[type],
          })),
        },
      ],
      records,
    }),
    [labels, records],
  )

  const tableRecords = useMemo(() => {
    const dimension = mode === 'table' ? collection.groupings.find(({ id }) => id === groupBy) : undefined
    if (!dimension) return records
    const rank = new Map(dimension.options.map((option, index) => [option.id, index]))
    const rankOf = (item: DocumentsRecord) => {
      const groupId = dimension.getGroupId(item)
      if (groupId === null) return rank.size + 1
      return rank.get(groupId) ?? rank.size
    }
    return [...records].sort((a, b) => rankOf(a) - rankOf(b))
  }, [collection, groupBy, mode, records])

  const columns = useMemo(() => createDocumentsColumns(context, selectable), [context, selectable])
  const rowSelection = useMemo(() => Object.fromEntries(selectedIds.map((id) => [id, true as const])), [selectedIds])
  const { table } = useDataTable<DocumentsRecord>({
    columns,
    data: tableRecords,
    enableRowSelection: selectable,
    getRowId: (item) => item.id,
    onRowSelectionChange: (selection) => setSelectedIds(Object.keys(selection).filter((id) => selection[id])),
    rowSelection,
  })

  const selectionBar = (rows: readonly DocumentsRecord[], clear: () => void) => (
    <ActionBar
      actions={disableWhileReloading(
        createDocumentsSelectionActions({
          labels,
          onBulkDelete,
          onBulkDownload,
          onBulkPinnedChange,
          onDone: clear,
          selectedRows: rows,
        }),
        isReloading,
      )}
      className="pointer-events-auto"
      clearSelectionLabel={labels.clearSelection}
      formatSelection={labels.selectedCount}
      label={labels.selectionActions}
      onClearSelection={clear}
      selectedCount={rows.length}
      selectedRows={rows}
    />
  )
  const selectedRows = useMemo(() => records.filter((item) => selectedSet.has(item.id)), [records, selectedSet])
  const allSelected = records.length > 0 && records.every((item) => selectedSet.has(item.id))

  const isReloading = isDataCollectionReloading(pending, records.length)

  const loadState = dataCollectionLoadState({
    error,
    labels,
    onRetry,
    pending: pending && !isReloading,
    skeleton: <DocumentsSkeleton label={labels.loading} />,
  })

  const hasRecords = total === undefined ? records.length > 0 : total > 0

  return (
    <DataCollectionFrame
      className={cn('lg:[&_[data-slot=gallery-view]]:grid-cols-4', className)}
      data-block="documents"
      subheader={loadState ? undefined : <DocumentsPinned context={context} records={pinnedRecords} />}
      title={labels.title}
      toolbar={
        <DocumentsToolbar
          accept={uploadAccept}
          creatorFilter={creatorFilter}
          groupBy={groupBy}
          labels={labels}
          left={
            <DataCollectionViewSwitcher<DocumentsView>
              counts={counts}
              icons={viewIcons}
              label={labels.viewList}
              locale={locale}
              modified={savedViewModified}
              onSavedViewCreate={onSavedViewCreate}
              onSavedViewDelete={onSavedViewDelete}
              onSavedViewDuplicate={onSavedViewDuplicate}
              onSavedViewRename={onSavedViewRename}
              onSavedViewSelect={onSavedViewSelect}
              onSavedViewUpdate={onSavedViewUpdate}
              onViewChange={setView}
              savedViewId={savedViewId}
              savedViewLabels={labels.savedViews}
              savedViews={savedViews}
              savedViewsLoading={savedViewsLoading}
              savedViewsPending={savedViewsPending}
              view={view}
              viewCountName={labels.viewCountName}
              viewLabels={labels.views}
              views={documentsViews}
            />
          }
          loading={Boolean(loadState)}
          mode={mode}
          onCreateLink={onCreateLink}
          onCreateNote={onCreateNote}
          onCreatePage={onCreatePage}
          onCreatorFilterChange={onCreatorFilterChange ? setCreatorFilter : undefined}
          onGroupByChange={onGroupByChange ? setGroupBy : undefined}
          onModeChange={setMode}
          onSavePreference={onSavePreference}
          onSortChange={onSortChange ? setSort : undefined}
          onTypeFilterChange={onTypeFilterChange ? setTypeFilter : undefined}
          onUpload={onUpload}
          people={people}
          sort={sort}
          typeFilter={typeFilter}
          viewSettingsSchema={viewSettingsSchema}
        />
      }
    >
      {loadState ?? (
        <DataCollectionReloading label={labels.loading} reloading={isReloading}>
          <DataCollection<DocumentsRecord>
            collapsedGroupIds={collapsedGroupIds}
            collection={collection}
            emptyGroupMessage={labels.emptyGroup}
            emptyMessage={filtered ? labels.noResult : labels.empty[view]}
            footer={
              pageCount !== undefined && hasRecords ? (
                <CollectionPagination
                  buttonLabels={labels.paginationButtons}
                  formatRange={labels.pageRange}
                  label={labels.pagination}
                  onPageChange={setPage}
                  page={page}
                  pageCount={pageCount}
                  pageSize={pageSize}
                  total={total}
                />
              ) : undefined
            }
            getGroupToggleLabel={labels.groupToggle}
            getRowCanOpen={documentsOpens}
            getRowOpenLabel={(item) => labels.openRecord(item.name)}
            groupBy={groupBy}
            label={labels.title}
            listHeader={
              selectable && records.length > 0 ? (
                <DataCollectionListHeader
                  actions={records.some((item) => documentsRowActionsOf(context, item).length > 0)}
                  columns={documentsListColumns(labels)}
                  icon
                  selection={{
                    checked: allSelected,
                    indeterminate: selectedSet.size > 0 && !allSelected,
                    label: labels.selectAll,
                    onCheckedChange: (checked) => setSelectedIds(checked ? records.map((item) => item.id) : noIds),
                  }}
                  title={labels.columns.name}
                />
              ) : undefined
            }
            mode={mode}
            onCollapsedGroupIdsChange={
              onCollapsedGroupIdsChange ? (groupIds) => onCollapsedGroupIdsChange([...groupIds]) : undefined
            }
            onOpen={openRecord ? (item) => openRecord(item.id) : undefined}
            renderGalleryRecord={renderDocumentsGalleryCard(context)}
            renderListRecord={renderDocumentsListRow(context)}
            selectionActions={
              selectable ? ({ clearSelection, selectedRows: rows }) => selectionBar(rows, clearSelection) : undefined
            }
            table={table}
          />
        </DataCollectionReloading>
      )}
      {!loadState && mode === 'list' && selectable && selectedRows.length > 0 ? (
        <div className="pointer-events-none sticky bottom-3 flex justify-center">
          {selectionBar(selectedRows, () => setSelectedIds(noIds))}
        </div>
      ) : null}
    </DataCollectionFrame>
  )
}
