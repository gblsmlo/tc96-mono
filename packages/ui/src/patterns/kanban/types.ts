import type { ReactNode } from 'react'

/** A column of the board with its cards; the consumer owns the data. */
export interface KanbanColumnData<TCard = unknown> {
  /** Stable identifier of the column. */
  id: string
  /** Column title. */
  title: string
  /** Number shown in the column header. */
  count: number
  /** Cards of the column, in display order. */
  cards: TCard[]
  /** CSS color used for the column marker and its tinted surface. */
  color?: string
  /** Icon of the group the column shows; it replaces the color marker in the header. */
  icon?: ReactNode
  /** Hidden columns remain in consumer data so view settings can restore them. */
  hidden?: boolean
}

/** A swatch offered by the column settings popover. */
export interface KanbanColumnColorOption {
  /** Accessible name of the swatch. */
  label: string
  /** CSS color applied to the column. */
  value: string
}

/** Header actions of one column, returned by `getGroupActions`. */
export interface KanbanColumnActions {
  /** Accessible label for the add action. Defaults to a label containing the column title. */
  addLabel?: string
  /** Accessible label for the settings action. Defaults to a label containing the column title. */
  settingsLabel?: string
  /** Label of the color group in the column settings. */
  colorLabel?: string
  /** Label of the collapse switch in the column settings. */
  collapseLabel?: string
  /**
   * Swatches of the column settings; with `onColorChange` they enable the
   * popover.
   */
  colorOptions?: KanbanColumnColorOption[]
  /**
   * Called with the column id when the add button is pressed; omitted hides
   * the button.
   */
  onRecordAdd?: (columnId: string) => void
  /** Called with the column id when the plain settings button is pressed. */
  onSettingsOpen?: (columnId: string) => void
  /** Called with the column id and the chosen swatch value. */
  onColorChange?: (columnId: string, color: string) => void
}

/** A card move reported to `onRecordMove`. */
export interface KanbanCardMove<TCard = unknown> {
  /** The moved card. */
  card: TCard
  /** Key of the moved card. */
  cardId: string
  /** Column containing the card when the interaction started. */
  sourceColumnId: string
  /** Original zero-based position in the source column. */
  sourceIndex?: number
  /** Destination column; equal to sourceColumnId for an in-column reorder. */
  targetColumnId: string
  /** Requested zero-based position for consumer-owned persistence. */
  targetIndex?: number
}

/** An entry of the mobile column selector. */
export interface KanbanColumnOption {
  label: string
  value: string
}

export type KanbanBoardColumn<TCard = unknown> = KanbanColumnData<TCard> & {
  collapsed?: boolean
}
