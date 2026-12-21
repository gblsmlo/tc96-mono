import type { KanbanColumnData, KanbanColumnOption } from '../types'

export const DEFAULT_KANBAN_LOADING_COUNT = 2

export const KANBAN_VIEW_CLASS = 'h-full min-h-0'

export const KANBAN_STACK_CLASS = 'flex h-full min-h-0 flex-col gap-2'

export const KANBAN_MOBILE_PANEL_CLASS = 'grid min-h-0 flex-1 gap-2 md:hidden'

export const KANBAN_BOARD_SCROLL_AREA_CLASS = 'hidden min-h-0 flex-1 md:block'

export const KANBAN_BOARD_CLASS =
  'flex h-full min-h-full w-max items-start gap-2 [&>[data-slot=kanban-column]]:shrink-0 [&>[data-slot=kanban-column]:not([data-collapsed])]:w-76 xl:[&>[data-slot=kanban-column]:not([data-collapsed])]:w-88'

export function createColumnOptions(columns: KanbanColumnData[]): KanbanColumnOption[] {
  return columns.map((column) => ({
    label: `${column.title} · ${column.count}`,
    value: column.id,
  }))
}
