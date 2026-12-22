import { flexRender, type RowData } from '@tanstack/react-table'
import { calendarDateKey, calendarRange, isSameCalendarDate } from '@tc96/ui/helpers/calendar-date'
import { resolveTimeZone } from '@tc96/ui/helpers/date'
import { toZonedDateTime } from '@tc96/ui/helpers/zoned-date-time'
import { viewStatusLabels } from '@tc96/ui/lib/vocabulary'
import { ScrollArea } from '@tc96/ui/scroll-area'
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@tc96/ui/table'
import { CalendarItemSkeleton } from '../../calendar/components/calendar-item-skeleton'
import { CalendarMonthDayCellFrame, CalendarMonthGridFrame } from '../../calendar/components/calendar-month-grid-frame'
import {
  CalendarAllDayCellFrame,
  CalendarDayColumnFrame,
  CalendarNowLine,
  CalendarSkeletonBlocks,
  CalendarTimeGridFrame,
} from '../../calendar/components/calendar-time-grid-frame'
import type { CalendarViewProps } from '../../calendar/composition/calendar-view/calendar-view'
import { useNow } from '../../calendar/hooks/use-now'
import {
  CALENDAR_HOUR_LABELS,
  CALENDAR_VIEW_CLASS,
  calendarDayNumberLabels,
  createCalendarLabelFormatters,
  DEFAULT_CALENDAR_LOCALE,
  DEFAULT_CALENDAR_WEEK_STARTS_ON,
} from '../../calendar/lib/calendar-frame'
import {
  calendarSkeletonBlocks,
  calendarSkeletonDays,
  DEFAULT_CALENDAR_LOADING_COUNT,
} from '../../calendar/lib/calendar-skeleton'
import type { DataGridProps } from '../../data-grid/components/data-grid'
import { DataGridColumnHeaderLabel } from '../../data-grid/components/data-grid-column-header-label'
import { DataGridBodyFrame, DataGridFrame } from '../../data-grid/components/data-grid-frame'
import { DataGridHeaderRows } from '../../data-grid/components/data-grid-header-rows'
import { DataGridSkeletonRows } from '../../data-grid/components/data-grid-skeleton-rows'
import { buildColumnLayouts, gridMinWidthOf } from '../../data-grid/lib/column-layout'
import { resolveColumnSizing } from '../../data-grid/lib/columns'
import { resolveDensity } from '../../data-grid/lib/density'
import { createSkeletonRowIds, DEFAULT_LOADING_ROW_COUNT, selfPaginatedPageSize } from '../../data-grid/lib/skeleton'
import type { DataTableProps } from '../../data-table/data-table'
import { DataTableColGroup, FIXED_TABLE_CLASS, tableMinWidthOf } from '../../data-table/data-table-col-group'
import type { DataTableTable } from '../../data-table/data-table-features'
import { DataTableSkeletonRows } from '../../data-table/data-table-skeleton-rows'
import { GalleryRowSkeleton } from '../../gallery/components/gallery-row-skeleton'
import type { GalleryViewProps } from '../../gallery/components/gallery-view'
import {
  KanbanColumnFrame,
  KanbanColumnSettingsButton,
  KanbanColumnSkeletonCards,
} from '../../kanban/components/kanban-column-frame'
import { KanbanColumnSelector } from '../../kanban/components/kanban-column-selector'
import type { KanbanColumnSettingsProps } from '../../kanban/components/kanban-column-settings'
import type { KanbanViewProps } from '../../kanban/composition/kanban-view/kanban-view'
import {
  createColumnOptions,
  DEFAULT_KANBAN_LOADING_COUNT,
  KANBAN_BOARD_CLASS,
  KANBAN_BOARD_SCROLL_AREA_CLASS,
  KANBAN_MOBILE_PANEL_CLASS,
  KANBAN_STACK_CLASS,
  KANBAN_VIEW_CLASS,
} from '../../kanban/lib/board-layout'
import type { KanbanColumnData } from '../../kanban/types'
import { projectCollection } from '../../layout-shared/lib/project-collection'
import { DEFAULT_LOADING_ROWS, skeletonKeys } from '../../layout-shared/lib/skeleton-keys'
import { ListRowSkeleton } from '../../list-view/components/list-row-skeleton'
import type { ListViewProps } from '../../list-view/components/list-view'
import { ListViewColumnsHeader } from '../../list-view/components/list-view-header'
import { useCollectionLoadingLabel } from '../store/collection-loading-label'
import { useCollectionPreferences } from '../store/collection-provider'
import type { CollectionGroup, CollectionGroupingId, CollectionRecords } from '../types/collection'
import { createKanbanColumns, type KanbanColumnStateGetter } from './kanban-columns'

const PLACEHOLDER_KANBAN_COLUMNS = 3

const labelProp = (label: string | undefined) => (label ? { label } : {})

const ignore = () => undefined

const renderDisabledSettings = ({ label }: KanbanColumnSettingsProps) => (
  <KanbanColumnSettingsButton disabled label={label} />
)

type FallbackDataGridProps<TRecord extends RowData> = Pick<
  DataGridProps<TRecord>,
  'className' | 'density' | 'fillColumn' | 'loadingAnatomy' | 'loadingCount' | 'loadingLabel' | 'maxHeight' | 'table'
>

type FallbackKanbanProps<TRecord> = Pick<
  KanbanViewProps<TRecord>,
  | 'collapsedGroupIds'
  | 'defaultCollapsedGroupIds'
  | 'getGroupActions'
  | 'loadingAnatomy'
  | 'loadingCount'
  | 'loadingLabel'
  | 'mobileColumnHint'
  | 'onCollapsedGroupIdsChange'
  | 'renderGroupTitle'
  | 'renderHeaderActions'
> & { getColumnState?: KanbanColumnStateGetter<TRecord> }

type FallbackCalendarProps<TRecord> = Pick<
  CalendarViewProps<TRecord>,
  'anchor' | 'loadingCount' | 'loadingLabel' | 'locale' | 'mode' | 'now' | 'timeZone' | 'weekStartsOn'
>

interface CollectionLayoutFallbackProps<TRecord extends RowData> {
  calendar?: FallbackCalendarProps<TRecord>
  collection?: CollectionRecords<TRecord>
  datagrid?: FallbackDataGridProps<TRecord>
  datatable?: Pick<DataTableProps<TRecord>, 'loadingAnatomy' | 'loadingCount' | 'loadingLabel' | 'table'>
  gallery?: Pick<GalleryViewProps<TRecord>, 'loadingAnatomy' | 'loadingCount' | 'loadingLabel'>
  groups?: readonly CollectionGroup<TRecord>[]
  kanban?: FallbackKanbanProps<TRecord>
  list?: Pick<
    ListViewProps<TRecord>,
    'columns' | 'header' | 'loadingAnatomy' | 'loadingCount' | 'loadingLabel' | 'selection'
  >
}

export function CollectionLayoutFallback<TRecord extends RowData>({
  calendar,
  collection,
  datagrid,
  datatable,
  gallery,
  groups,
  kanban,
  list,
}: CollectionLayoutFallbackProps<TRecord>) {
  const { preferences } = useCollectionPreferences()
  const layout = preferences.layout
  const definitionLabel = useCollectionLoadingLabel()

  if (layout === 'datagrid') {
    return (
      <DataGridFallback
        datagrid={datagrid}
        label={datagrid?.loadingLabel ?? definitionLabel ?? viewStatusLabels.loadingRow}
      />
    )
  }

  if (layout === 'datatable') {
    const table = datatable?.table as DataTableTable<TRecord> | undefined
    const headerGroups = table?.getHeaderGroups() ?? []
    const columns = table?.getVisibleLeafColumns() ?? []
    const resizedColumnIds = Object.keys(table?.store.state.columnSizing ?? {})
    const loadingLabel = datatable?.loadingLabel ?? definitionLabel ?? viewStatusLabels.loadingRow
    return (
      <div
        className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-md border bg-background"
        data-layout={layout}
        data-slot="collection-layout-fallback"
      >
        <Table
          aria-busy="true"
          className={FIXED_TABLE_CLASS}
          style={{ minWidth: tableMinWidthOf(columns, resizedColumnIds) }}
        >
          <DataTableColGroup columns={columns} resizedColumnIds={resizedColumnIds} />
          <TableHeader>
            {headerGroups.map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            <DataTableSkeletonRows
              anatomy={datatable?.loadingAnatomy ?? {}}
              columns={columns}
              label={loadingLabel}
              rowCount={datatable?.loadingCount ?? DEFAULT_LOADING_ROWS}
              scope="fallback"
            />
          </TableBody>
        </Table>
      </div>
    )
  }

  if (layout === 'gallery') {
    return (
      <div
        className="grid min-w-0 grid-cols-1 items-stretch gap-3 sm:grid-cols-2 lg:grid-cols-3"
        data-layout={layout}
        data-slot="collection-layout-fallback"
      >
        {skeletonKeys('fallback', gallery?.loadingCount ?? 4).map((key) => (
          <GalleryRowSkeleton
            key={key}
            {...gallery?.loadingAnatomy}
            {...labelProp(gallery?.loadingLabel ?? definitionLabel)}
          />
        ))}
      </div>
    )
  }

  if (layout === 'kanban') {
    return (
      <KanbanFallback
        columns={fallbackKanbanColumns(collection, groups, preferences.groupBy, kanban?.getColumnState)}
        kanban={kanban}
        label={kanban?.loadingLabel ?? definitionLabel}
      />
    )
  }

  if (layout === 'calendar') {
    return <CalendarFallback calendar={calendar} label={calendar?.loadingLabel ?? definitionLabel} />
  }

  return (
    <div
      className="min-w-0 flex-1 rounded-lg border border-border/80 bg-card/40"
      data-layout={layout}
      data-slot="collection-layout-fallback"
    >
      {list?.header ? (
        <div className="border-b">{list.header}</div>
      ) : list?.columns?.length ? (
        <div className="border-b">
          <ListViewColumnsHeader columns={list.columns} selection={list.selection} />
        </div>
      ) : null}
      <div className="flex flex-col gap-1 p-1">
        <div className="flex flex-col gap-0.5">
          {skeletonKeys('fallback', list?.loadingCount ?? DEFAULT_LOADING_ROWS).map((key) => (
            <ListRowSkeleton
              key={key}
              {...list?.loadingAnatomy}
              {...labelProp(list?.loadingLabel ?? definitionLabel)}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

function DataGridFallback<TRecord extends RowData>({
  datagrid,
  label,
}: Readonly<{
  datagrid: FallbackDataGridProps<TRecord> | undefined
  label: string
}>) {
  const table = datagrid?.table
  const columns = table?.getVisibleLeafColumns() ?? []
  const sizing = resolveColumnSizing(columns, datagrid?.fillColumn, Object.keys(table?.store.state.columnSizing ?? {}))
  const columnLayouts = buildColumnLayouts(columns, sizing)

  return (
    <DataGridFrame
      fill={Boolean(sizing.fillColumnId) || sizing.growColumnIds.size > 0}
      rootProps={{
        className: datagrid?.className,
        'data-layout': 'datagrid',
        'data-slot': 'collection-layout-fallback',
      }}
      viewportProps={{
        'aria-busy': true,
        'aria-colcount': columns.length,
        role: 'grid',
        style: { maxHeight: datagrid?.maxHeight },
      }}
    >
      {table ? (
        <>
          <DataGridHeaderRows
            columnLayouts={columnLayouts}
            sizing={sizing}
            renderHeader={(header) => <DataGridColumnHeaderLabel header={header} />}
            table={table}
          />
          <DataGridBodyFrame style={{ minWidth: gridMinWidthOf(columns, sizing) }}>
            <DataGridSkeletonRows
              columnLayouts={columnLayouts}
              columns={columns}
              density={resolveDensity(table, datagrid?.density)}
              headerRowCount={table.getHeaderGroups().length}
              label={label}
              rowIds={createSkeletonRowIds(
                datagrid?.loadingCount ?? selfPaginatedPageSize(table) ?? DEFAULT_LOADING_ROW_COUNT,
              )}
              {...(datagrid?.loadingAnatomy ? { anatomy: datagrid.loadingAnatomy } : {})}
            />
          </DataGridBodyFrame>
        </>
      ) : null}
    </DataGridFrame>
  )
}

function fallbackKanbanColumns<TRecord>(
  collection: CollectionRecords<TRecord> | undefined,
  groups: readonly CollectionGroup<TRecord>[] | undefined,
  groupBy: CollectionGroupingId | null,
  getColumnState: KanbanColumnStateGetter<TRecord> | undefined,
): KanbanColumnData<TRecord>[] {
  if (groups) return createKanbanColumns(groups, getColumnState)
  if (collection?.groupings.some(({ id }) => id === groupBy))
    return createKanbanColumns(projectCollection(collection, groupBy), getColumnState)

  return skeletonKeys('fallback-column', PLACEHOLDER_KANBAN_COLUMNS).map((id) => ({
    cards: [],
    count: 0,
    id,
    title: '',
  }))
}

function KanbanFallback<TRecord>({
  columns,
  kanban,
  label,
}: Readonly<{
  columns: KanbanColumnData<TRecord>[]
  kanban: FallbackKanbanProps<TRecord> | undefined
  label: string | undefined
}>) {
  const shownColumns = columns.filter((column) => !column.hidden)
  const collapsedIds = kanban?.collapsedGroupIds ?? kanban?.defaultCollapsedGroupIds ?? []
  const firstColumn = shownColumns[0]
  const renderColumn = (column: KanbanColumnData<TRecord>) => {
    const actions = kanban?.getGroupActions?.(column)

    return (
      <KanbanColumnFrame
        column={collapsedIds.includes(column.id) ? { ...column, collapsed: true } : column}
        key={column.id}
        loading
        renderSettings={renderDisabledSettings}
        {...(actions ? { actions } : {})}
        {...(kanban?.onCollapsedGroupIdsChange ? { onCollapsedChange: ignore } : {})}
        {...(kanban?.renderGroupTitle ? { renderGroupTitle: kanban.renderGroupTitle } : {})}
        {...(kanban?.renderHeaderActions ? { renderHeaderActions: kanban.renderHeaderActions } : {})}
      >
        <KanbanColumnSkeletonCards
          columnId={column.id}
          count={kanban?.loadingCount ?? DEFAULT_KANBAN_LOADING_COUNT}
          {...(kanban?.loadingAnatomy ? { anatomy: kanban.loadingAnatomy } : {})}
          {...labelProp(label)}
        />
      </KanbanColumnFrame>
    )
  }

  return (
    <div aria-busy="true" className={KANBAN_VIEW_CLASS} data-layout="kanban" data-slot="collection-layout-fallback">
      <div className={KANBAN_STACK_CLASS}>
        <KanbanColumnSelector
          columns={createColumnOptions(shownColumns)}
          onValueChange={ignore}
          value={firstColumn?.id ?? ''}
          {...(kanban?.mobileColumnHint ? { hint: kanban.mobileColumnHint } : {})}
        />
        <div className={KANBAN_MOBILE_PANEL_CLASS}>{firstColumn ? renderColumn(firstColumn) : null}</div>
        <ScrollArea className={KANBAN_BOARD_SCROLL_AREA_CLASS} fill scrollFade>
          <div className={KANBAN_BOARD_CLASS}>{shownColumns.map(renderColumn)}</div>
        </ScrollArea>
      </div>
    </div>
  )
}

function CalendarFallback<TRecord>({
  calendar,
  label,
}: Readonly<{
  calendar: FallbackCalendarProps<TRecord> | undefined
  label: string | undefined
}>) {
  const now = useNow(calendar?.now)
  const timeZone = calendar?.timeZone ?? resolveTimeZone()
  const mode = calendar?.mode ?? 'week'
  const anchorDate = toZonedDateTime(calendar?.anchor ?? now, timeZone).date
  const zonedNow = toZonedDateTime(now, timeZone)
  const range = calendarRange(anchorDate, mode, calendar?.weekStartsOn ?? DEFAULT_CALENDAR_WEEK_STARTS_ON)
  const labels = createCalendarLabelFormatters(calendar?.locale ?? DEFAULT_CALENDAR_LOCALE, timeZone)

  if (mode === 'month') {
    const skeletonDays = calendarSkeletonDays(
      range,
      calendar?.loadingCount ?? DEFAULT_CALENDAR_LOADING_COUNT,
      anchorDate.month,
    )

    return (
      <div
        aria-busy="true"
        className={CALENDAR_VIEW_CLASS}
        data-calendar-mode={mode}
        data-layout="calendar"
        data-slot="collection-layout-fallback"
      >
        <CalendarMonthGridFrame
          gridLabel={labels.monthTitle(anchorDate)}
          range={range}
          renderDay={(date) => (
            <CalendarMonthDayCellFrame
              date={date}
              isOutsideMonth={date.month !== anchorDate.month}
              isToday={isSameCalendarDate(date, zonedNow.date)}
              key={calendarDateKey(date)}
            >
              {skeletonDays.has(calendarDateKey(date)) ? <CalendarItemSkeleton {...labelProp(label)} /> : null}
            </CalendarMonthDayCellFrame>
          )}
          weekdayLabels={range.slice(0, 7).map(labels.weekdayShort)}
        />
      </div>
    )
  }

  const blocksByDay = calendarSkeletonBlocks(range)

  return (
    <div
      aria-busy="true"
      className={CALENDAR_VIEW_CLASS}
      data-calendar-mode={mode}
      data-layout="calendar"
      data-slot="collection-layout-fallback"
    >
      <CalendarTimeGridFrame
        dayNumberLabels={calendarDayNumberLabels(range, labels)}
        gridLabel={labels.rangeTitle(range)}
        hourLabels={CALENDAR_HOUR_LABELS}
        range={range}
        renderAllDayCell={(date) => <CalendarAllDayCellFrame date={date} key={calendarDateKey(date)} />}
        renderDayColumn={(date) => {
          const isToday = isSameCalendarDate(date, zonedNow.date)

          return (
            <CalendarDayColumnFrame
              date={date}
              headingLabel={labels.fullDate(date)}
              isToday={isToday}
              key={calendarDateKey(date)}
            >
              <CalendarSkeletonBlocks blocks={blocksByDay.get(calendarDateKey(date)) ?? []} {...labelProp(label)} />
              {isToday ? <CalendarNowLine minutes={zonedNow.minutes} /> : null}
            </CalendarDayColumnFrame>
          )
        }}
        timeZoneLabel={labels.timeZoneLabel(now)}
        today={zonedNow.date}
      />
    </div>
  )
}
