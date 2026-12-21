import { DotsThreeIcon, PlusIcon } from '@phosphor-icons/react'
import { Button } from '@tc96/ui/button'
import { ScrollArea } from '@tc96/ui/scroll-area'
import { Skeleton } from '@tc96/ui/skeleton'
import { cn } from '@tc96/ui/lib/cn'
import type { CSSProperties, ReactNode, Ref } from 'react'
import { useId } from 'react'
import { defaultColumnColor } from '../lib/column-color'
import type { KanbanBoardColumn, KanbanColumnActions, KanbanColumnData } from '../types'
import { KanbanBadge } from './kanban-badge'
import { KanbanCardSkeleton, type KanbanCardSkeletonAnatomy } from './kanban-card-skeleton'
import type { KanbanColumnSettingsProps } from './kanban-column-settings'

export function KanbanColumnSettingsButton({
  disabled,
  label,
  onClick,
}: Readonly<{ disabled: boolean; label: string; onClick?: () => void }>) {
  return (
    <Button aria-label={label} disabled={disabled} onClick={onClick} size="icon-sm" variant="ghost">
      <DotsThreeIcon aria-hidden="true" />
    </Button>
  )
}

export function KanbanColumnSkeletonCards({
  anatomy,
  columnId,
  count,
  label,
}: Readonly<{
  anatomy?: KanbanCardSkeletonAnatomy
  columnId: string
  count: number
  label?: string
}>) {
  return Array.from({ length: count }, (_, position) => `${columnId}-loading-${position + 1}`).map((key) => (
    <KanbanCardSkeleton key={key} {...anatomy} {...(label ? { label } : {})} />
  ))
}

function KanbanColumnHeader<TCard>({
  actions,
  column,
  loading,
  onCollapsedChange,
  renderGroupTitle,
  renderHeaderActions,
  renderSettings,
  titleId,
}: Readonly<{
  actions?: KanbanColumnActions
  column: KanbanBoardColumn<TCard>
  loading: boolean
  onCollapsedChange?: (collapsed: boolean) => void
  renderGroupTitle?: (column: KanbanColumnData<TCard>) => ReactNode
  renderHeaderActions?: (column: KanbanColumnData<TCard>) => ReactNode
  renderSettings: (props: KanbanColumnSettingsProps) => ReactNode
  titleId: string
}>) {
  const settingsLabel = actions?.settingsLabel ?? `Configurar seção ${column.title}`
  const settingsPopover = Boolean((actions?.onColorChange && actions.colorOptions?.length) || onCollapsedChange)

  return (
    <header
      className={cn(
        'mb-3 flex shrink-0 items-center justify-between gap-3 pt-3',
        column.collapsed ? 'flex-col px-1.5' : 'px-5',
      )}
    >
      <div className={cn('flex min-w-0 items-center gap-2', column.collapsed && 'flex-col')}>
        <span
          aria-hidden="true"
          className="flex h-7 shrink-0 items-center justify-center text-muted-foreground [&_svg]:size-4"
          data-slot="kanban-column-marker"
        >
          {column.icon ?? (
            <span className="size-3 rounded-full" style={{ backgroundColor: column.color ?? defaultColumnColor }} />
          )}
        </span>
        <h2
          className={cn(
            'truncate font-medium text-sm leading-none',
            column.collapsed && 'max-h-48 [writing-mode:vertical-rl]',
          )}
          id={titleId}
        >
          {renderGroupTitle?.(column) ?? column.title}
        </h2>
        <KanbanBadge tone="neutral">
          {loading ? <Skeleton aria-hidden="true" className="h-4 w-3" /> : column.count}
        </KanbanBadge>
      </div>
      {actions?.onSettingsOpen ||
      settingsPopover ||
      (!column.collapsed && actions?.onRecordAdd) ||
      renderHeaderActions ? (
        <div className={cn('flex shrink-0 items-center gap-0.5', column.collapsed && 'flex-col')}>
          {!column.collapsed && actions?.onRecordAdd ? (
            <Button
              aria-label={actions.addLabel ?? `Adicionar item à seção ${column.title}`}
              disabled={loading}
              onClick={() => actions.onRecordAdd?.(column.id)}
              size="icon-sm"
              variant="ghost"
            >
              <PlusIcon aria-hidden="true" />
            </Button>
          ) : null}
          {settingsPopover ? (
            renderSettings({
              actions: actions ?? {},
              column,
              disabled: loading,
              label: settingsLabel,
              ...(onCollapsedChange ? { onCollapsedChange } : {}),
            })
          ) : actions?.onSettingsOpen ? (
            <KanbanColumnSettingsButton
              disabled={loading}
              label={settingsLabel}
              onClick={() => actions.onSettingsOpen?.(column.id)}
            />
          ) : null}
          {renderHeaderActions?.(column)}
        </div>
      ) : null}
    </header>
  )
}

/**
 * The box, header and card list of a column, without drag and drop or the
 * settings popover, so the collection's loading fallback draws the same
 * geometry before the board's code loads.
 */
export function KanbanColumnFrame<TCard>({
  actions,
  bodyRef,
  children,
  className,
  column,
  loading,
  onCollapsedChange,
  renderGroupTitle,
  renderHeaderActions,
  renderSettings,
}: Readonly<{
  actions?: KanbanColumnActions
  bodyRef?: Ref<HTMLDivElement>
  children: ReactNode
  className?: string
  column: KanbanBoardColumn<TCard>
  loading: boolean
  onCollapsedChange?: (collapsed: boolean) => void
  renderGroupTitle?: (column: KanbanColumnData<TCard>) => ReactNode
  renderHeaderActions?: (column: KanbanColumnData<TCard>) => ReactNode
  renderSettings: (props: KanbanColumnSettingsProps) => ReactNode
}>) {
  const titleId = `kanban-column-title-${useId()}`
  const color = column.color ?? defaultColumnColor
  const surfaceStyle: CSSProperties = {
    backgroundColor: `color-mix(in srgb, var(--card) 96%, ${color} 4%)`,
    borderColor: `color-mix(in srgb, ${color} 8%, transparent)`,
  }

  return (
    <section
      aria-labelledby={titleId}
      data-collapsed={column.collapsed ? 'true' : undefined}
      data-slot="kanban-column"
      className={cn(
        'flex h-full max-h-full min-h-0 min-w-0 max-w-full flex-col rounded-lg border border-border bg-card text-card-foreground shadow-none',
        column.collapsed && 'w-12',
        className,
      )}
      style={surfaceStyle}
    >
      <KanbanColumnHeader
        column={column}
        loading={loading}
        renderSettings={renderSettings}
        titleId={titleId}
        {...(actions ? { actions } : {})}
        {...(onCollapsedChange ? { onCollapsedChange } : {})}
        {...(renderGroupTitle ? { renderGroupTitle } : {})}
        {...(renderHeaderActions ? { renderHeaderActions } : {})}
      />

      {!column.collapsed ? (
        <ScrollArea className="min-h-0 flex-1" fill scrollFade>
          <div ref={bodyRef} className="grid h-full min-h-full min-w-0 max-w-full content-start gap-2 px-2 pb-2">
            {children}
          </div>
        </ScrollArea>
      ) : null}
    </section>
  )
}
