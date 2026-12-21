import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import type { PersonPropertyOption } from '../../properties/display/person/person-property'
import type { RecordGroupFilterProps } from '../../record-group/core'
import type { ChecklistDensity, ChecklistVariant } from '../lib/variants'

export type { ChecklistDensity, ChecklistVariant } from '../lib/variants'

/** One item of a checklist. */
export interface ChecklistItem {
  /** Author id; `undefined` hides the property and `null` shows it empty. */
  authorId?: string | null
  /** Whether the item is done. */
  completed: boolean
  /** ISO due date; `undefined` hides the property and `null` shows it empty. */
  dueDate?: string | null
  /** Stable id of the item. */
  id: string
  /** Text of the item. */
  title: string
}

/** Props of `Checklist`. */
export interface ChecklistProps extends Omit<ComponentPropsWithoutRef<'section'>, 'title'> {
  /** Content placed in the header, before the filter and the add triggers. */
  actions?: ReactNode
  /** Text of the add button of `emptyState="add-button"` and label of the add trigger. */
  addLabel?: string
  /** Accessible name of the checklist. */
  ariaLabel: string
  /** People an item author can be picked from. */
  authorOptions?: readonly PersonPropertyOption[]
  /** Disables the draft row while the consumer persists a new item. */
  creating?: boolean
  /** Row height and checkbox hit area. */
  density?: ChecklistDensity
  /** What an empty list shows: `draft` keeps the draft row; `add-button` shows only an add button, which opens the list with the draft focused, until there are items or the filter narrows them. */
  emptyState?: 'draft' | 'add-button'
  /** Filter rendered in the header beside the add trigger. It filters nothing: the consumer filters `items`. */
  filter?: RecordGroupFilterProps
  /** Items to show, in display order. */
  items: readonly ChecklistItem[]
  /** Locale of due-date labels. */
  locale?: string
  /** Placeholder of the draft row. Defaults to `Adicionar uma nova etapa`. */
  newItemPlaceholder?: string
  /** Controlled text of the draft row. */
  newItemTitle: string
  /** Called with the trimmed title when the draft is submitted; `completed` is true when the draft checkbox was checked. */
  onCreate: (title: string, completed: boolean) => void
  /** Called when a handler throws or rejects, so the consumer can alert, toast or rethrow. Without it the error is rethrown. */
  onError?: (error: unknown) => void
  /** Turns every title into a button that opens the item. */
  onItemClick?: (item: ChecklistItem) => void
  /** Called when an author is picked; without it the author is read-only. */
  onItemAuthorChange?: (id: string, authorId: string) => void
  /** Called when a checkbox is toggled. */
  onItemCompletionChange: (id: string, completed: boolean) => void
  /** Adds a delete button to every row. */
  onItemDelete?: (id: string) => void
  /** Called when a due date is picked or cleared; without it the due date is read-only. */
  onItemDueDateChange?: (id: string, dueDate: string | null) => void
  /** Called with the item id and the target index after a drag or an Alt+Arrow move. */
  onItemMove: (id: string, targetIndex: number) => void
  /** Called with a non-empty title when a rename is committed. */
  onItemRename: (id: string, title: string) => void
  /** Called as the draft text changes. */
  onNewItemTitleChange: (title: string) => void
  /** Disables checkboxes and removes the draft row and drag handles. */
  readOnly?: boolean
  /** Renders the add trigger in the header; the draft row still creates items when it is `false`. Defaults to `false`. */
  showAddAction?: boolean
  /** Title shown with the progress count. Without it there is no title, and the header still renders when it has triggers. */
  title?: ReactNode
  /** Time zone used to compare due dates with today. */
  timeZone?: string
  /** `card` frames the list and `plain` leaves the frame to a parent. */
  variant?: ChecklistVariant
}
