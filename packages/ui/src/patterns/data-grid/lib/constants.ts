import { BAR_ROW_HEIGHT_PX } from '../../layout-shared/lib/layout-metrics'
import type { CollectionDensity, DataGridAlign } from '../types'

export const HEADER_ALIGN: Record<DataGridAlign, string> = {
  center: 'justify-center',
  end: 'justify-end',
  start: 'justify-start',
}

export const CELL_ALIGN: Record<DataGridAlign, string> = {
  center: 'text-center justify-center',
  end: 'text-end justify-end',
  start: 'text-start justify-start',
}

export const ROW_DENSITY: Record<CollectionDensity, string> = {
  comfortable: 'min-h-14',
  compact: 'min-h-9',
  medium: 'min-h-11',
}

export const CELL_DENSITY: Record<CollectionDensity, string> = {
  comfortable: 'py-3',
  compact: 'py-1.5',
  medium: 'py-2',
}

export const ROW_HEIGHT: Record<CollectionDensity, number> = {
  comfortable: 56,
  compact: 36,
  medium: 44,
}

export const DEFAULT_MAX_HEIGHT_PX = 600
export const FALLBACK_HEADER_HEIGHT_PX = BAR_ROW_HEIGHT_PX
export const BOTTOM_BAR_HEIGHT_PX = 36

export const DRAG_SCROLL_THRESHOLD_PX = 8
export const DRAG_CLICK_SUPPRESSION_MS = 500
export const PENDING_SELECT_CLICK_WINDOW_MS = 750
export const DRAG_SCROLL_EXCLUDED_TARGETS = [
  'a',
  'button',
  'input',
  'select',
  'textarea',
  '[contenteditable="true"]',
  '[data-grid-select-trigger]',
  '[role="button"]',
  '[role="checkbox"]',
  '[role="combobox"]',
  '[role="columnheader"]',
  '[role="menuitem"]',
  '[role="menuitemcheckbox"]',
  '[role="option"]',
  '[role="separator"]',
].join(',')

export const SELECT_TRIGGER_SELECTOR = '[data-grid-select-trigger]'
export const CELL_SELECTOR = '[data-slot="data-grid-cell"]'
export const HEADER_SELECTOR = '[data-slot="data-grid-header"]'

export const RESIZE_STEP_PX = 8
export const DEFAULT_MIN_COLUMN_SIZE = 20
export const DEFAULT_MAX_COLUMN_SIZE = Number.MAX_SAFE_INTEGER

export const NON_NAVIGABLE_COLUMN_IDS: readonly string[] = ['select', 'actions', 'drag']
