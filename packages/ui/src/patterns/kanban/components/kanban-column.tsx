import { CollisionPriority } from '@dnd-kit/abstract'
import { useDroppable } from '@dnd-kit/react'
import { viewStatusLabels } from '@tc96/ui/lib/vocabulary'
import { cn } from '@tc96/ui/lib/cn'
import type { ReactNode } from 'react'
import { memo, useId } from 'react'
import { DEFAULT_KANBAN_LOADING_COUNT } from '../lib/board-layout'
import { createColumnDropId } from '../lib/drag-and-drop'
import type { KanbanBoardColumn, KanbanColumnActions, KanbanColumnData } from '../types'
import type { KanbanCardSkeletonAnatomy } from './kanban-card-skeleton'
import { KanbanColumnFrame, KanbanColumnSkeletonCards } from './kanban-column-frame'
import { KanbanColumnSettings, type KanbanColumnSettingsProps } from './kanban-column-settings'
import { SortableKanbanCard } from './sortable-kanban-card'

/** Props of `KanbanColumn`. */
export interface KanbanColumnProps<TCard = unknown> {
  /** Column data to render. */
  column: KanbanColumnData<TCard>
  /** Renders the column collapsed; the settings button stays. */
  collapsed?: boolean
  /** Called when the collapse switch changes. */
  onCollapsedChange?: (collapsed: boolean) => void
  /** Returns the card of a record. */
  renderRecord: (card: TCard) => ReactNode
  /** Stable key of a card. */
  getKey: (card: TCard) => string | number
  /** Text shown when the column has no cards. */
  emptyGroupLabel?: ReactNode
  /** Classes merged after the column classes. */
  className?: string
  /** Drag id of a card; set by the view. */
  getCardDragId?: (card: TCard) => string
  /** Accessible name of a card. */
  getRecordLabel?: (card: TCard) => string
  /** Whether a card drags while `sortableCards` is on. */
  getRecordCanMove?: (card: TCard) => boolean
  /** Renders skeleton cards. */
  loading?: boolean
  /** Shape of the skeleton card. */
  loadingAnatomy?: KanbanCardSkeletonAnatomy
  /** Skeleton cards while loading. */
  loadingCount?: number
  /** Accessible name of the skeleton cards. */
  loadingLabel?: string
  /** Replaces the column title. */
  renderGroupTitle?: (column: KanbanColumnData<TCard>) => ReactNode
  /** Extra content in the header. */
  renderHeaderActions?: (column: KanbanColumnData<TCard>) => ReactNode
  /** Makes the cards drag and sort. */
  sortableCards?: boolean
  /** Header actions of the column. */
  actions?: KanbanColumnActions
}

const renderColumnSettings = (props: KanbanColumnSettingsProps) => <KanbanColumnSettings {...props} />

function KanbanEmptyState({ children, className }: Readonly<{ children: ReactNode; className?: string }>) {
  return (
    <div
      className={cn(
        'min-w-0 max-w-full rounded-md border border-dashed px-3 py-6 text-center text-muted-foreground text-sm',
        className,
      )}
    >
      {children}
    </div>
  )
}

interface KanbanColumnCardsProps<TCard> {
  column: KanbanBoardColumn<TCard>
  emptyGroupLabel: ReactNode
  getCardDragId?: (card: TCard) => string
  getRecordLabel: (card: TCard) => string
  getRecordCanMove?: (card: TCard) => boolean
  getKey: (card: TCard) => string | number
  loading: boolean
  loadingAnatomy?: KanbanCardSkeletonAnatomy
  loadingCount: number
  loadingLabel?: string
  renderRecord: (card: TCard) => ReactNode
  sortableCards: boolean
}

function KanbanColumnCards<TCard>({
  column,
  emptyGroupLabel,
  getCardDragId,
  getRecordLabel,
  getRecordCanMove,
  getKey,
  loading,
  loadingAnatomy,
  loadingCount,
  loadingLabel,
  renderRecord,
  sortableCards,
}: KanbanColumnCardsProps<TCard>) {
  if (loading) {
    return (
      <KanbanColumnSkeletonCards
        columnId={column.id}
        count={loadingCount}
        {...(loadingAnatomy ? { anatomy: loadingAnatomy } : {})}
        {...(loadingLabel ? { label: loadingLabel } : {})}
      />
    )
  }

  if (!column.cards.length) {
    return <KanbanEmptyState className="bg-card/60 py-10">{emptyGroupLabel}</KanbanEmptyState>
  }

  const sortable = sortableCards && getCardDragId

  return column.cards.map((card, index) => (
    <KanbanColumnCard
      card={card}
      columnId={column.id}
      dragLabel={`Mover card ${getRecordLabel(card)}`}
      index={index}
      key={getKey(card)}
      renderRecord={renderRecord}
      {...(sortable && (getRecordCanMove?.(card) ?? true) ? { dragId: getCardDragId(card) } : {})}
    />
  ))
}

interface KanbanColumnCardProps<TCard> {
  card: TCard
  columnId: string
  dragId?: string
  dragLabel: string
  index: number
  renderRecord: (card: TCard) => ReactNode
}

const KanbanColumnCard = memo(function KanbanColumnCard<TCard>({
  card,
  columnId,
  dragId,
  dragLabel,
  index,
  renderRecord,
}: KanbanColumnCardProps<TCard>) {
  const content = <KanbanCardContentSlot card={card} renderRecord={renderRecord} />

  if (dragId === undefined) {
    return (
      <div className="min-w-0 max-w-full" data-kanban-card-container="">
        {content}
      </div>
    )
  }

  return (
    <SortableKanbanCard columnId={columnId} dragLabel={dragLabel} id={dragId} index={index}>
      {content}
    </SortableKanbanCard>
  )
}) as <TCard>(props: KanbanColumnCardProps<TCard>) => ReactNode

const KanbanCardContentSlot = memo(function KanbanCardContentSlot<TCard>({
  card,
  renderRecord,
}: Pick<KanbanColumnCardProps<TCard>, 'card' | 'renderRecord'>) {
  return renderRecord(card)
}) as <TCard>(props: Pick<KanbanColumnCardProps<TCard>, 'card' | 'renderRecord'>) => ReactNode

/** One column of the board: header, count, actions and cards. */
export function KanbanColumn<TCard>({
  column: columnData,
  collapsed = false,
  renderRecord,
  getKey,
  emptyGroupLabel = viewStatusLabels.emptyColumn,
  className,
  getCardDragId,
  getRecordLabel = (card) => String(getKey(card)),
  getRecordCanMove,
  loading = false,
  loadingAnatomy,
  loadingCount = DEFAULT_KANBAN_LOADING_COUNT,
  loadingLabel,
  renderGroupTitle,
  renderHeaderActions,
  sortableCards = false,
  actions,
  onCollapsedChange,
}: KanbanColumnProps<TCard>) {
  const column: KanbanBoardColumn<TCard> = collapsed ? { ...columnData, collapsed } : columnData
  const instanceId = useId()
  const { ref } = useDroppable({
    accept: 'kanban-card',
    collisionPriority: CollisionPriority.Lowest,
    id: createColumnDropId(column.id, instanceId),
    data: { columnId: column.id, type: 'column' },
    disabled: !sortableCards || !!column.collapsed,
    type: 'kanban-column',
  })

  return (
    <KanbanColumnFrame
      bodyRef={ref}
      column={column}
      loading={loading}
      renderSettings={renderColumnSettings}
      {...(actions ? { actions } : {})}
      {...(className ? { className } : {})}
      {...(onCollapsedChange ? { onCollapsedChange } : {})}
      {...(renderGroupTitle ? { renderGroupTitle } : {})}
      {...(renderHeaderActions ? { renderHeaderActions } : {})}
    >
      <KanbanColumnCards
        column={column}
        emptyGroupLabel={emptyGroupLabel}
        getRecordLabel={getRecordLabel}
        {...(getRecordCanMove ? { getRecordCanMove } : {})}
        getKey={getKey}
        loading={loading}
        {...(loadingAnatomy ? { loadingAnatomy } : {})}
        loadingCount={loadingCount}
        renderRecord={renderRecord}
        sortableCards={sortableCards}
        {...(getCardDragId ? { getCardDragId } : {})}
        {...(loadingLabel ? { loadingLabel } : {})}
      />
    </KanbanColumnFrame>
  )
}
