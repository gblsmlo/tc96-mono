'use client'

import { cn } from '@tc96/ui/lib/cn'
import { useState } from 'react'
import { Editable, EditableField } from '../../../editable/index'

/** Text size of `EditableText`. */
export type EditableTextSize = 'sm' | 'base' | 'lg' | 'xl'

/** Props of `EditableText`. */
export interface EditableTextProps {
  /** Accessible name of the field. */
  ariaLabel: string
  /** Focuses the field on mount, which starts the edit session. */
  autoFocus?: boolean
  /** Classes added to the root element. */
  className?: string
  /** Value that stands for empty: the field starts an edit from an empty draft. */
  emptyValue?: string
  /** Renders a `textarea` that grows with its text. */
  multiline?: boolean
  /** Text shown while there is no value; it also names the empty add button. */
  placeholder?: string
  /** Shows the value without letting it change. */
  readOnly?: boolean
  /** Puts the confirmed value back instead of committing `null` when the draft is empty. */
  revertWhenEmpty?: boolean
  /** Text size of the field. */
  size?: EditableTextSize
  /** Input type of the field. */
  type?: 'email' | 'text'
  /** Confirmed value, or `null` when there is none. */
  value: string | null
  /** Called with the trimmed draft, or `null` when it is empty; not called when the draft equals the confirmed value. */
  onCommit: (value: string | null) => void
}

const sizeClassName: Record<EditableTextSize, string> = {
  base: 'text-base',
  lg: 'text-2xl',
  sm: 'text-sm',
  xl: 'text-[2rem]',
}

/** A text value that reads as plain text and edits in place while focused. Commits the trimmed draft on blur or Enter, and `null` when the draft is empty. */
export function EditableText({
  ariaLabel,
  autoFocus = false,
  className,
  emptyValue,
  multiline = false,
  placeholder,
  readOnly = false,
  revertWhenEmpty = false,
  size = 'base',
  type = 'text',
  value,
  onCommit,
}: Readonly<EditableTextProps>) {
  const confirmed = value ?? ''
  const [draft, setDraft] = useState(confirmed)
  const [editing, setEditing] = useState(false)
  const [syncedValue, setSyncedValue] = useState(confirmed)

  if (!editing && confirmed !== syncedValue) {
    setSyncedValue(confirmed)
    setDraft(confirmed)
  }

  const showsEmptyValue = !draft || draft === emptyValue

  const submit = (next: string) => {
    const trimmed = next.trim()
    if (!trimmed && revertWhenEmpty) return setDraft(confirmed)
    if (trimmed !== confirmed) onCommit(trimmed || null)
  }

  return (
    <Editable
      className="contents"
      editing={editing}
      onEditingChange={setEditing}
      onSubmit={submit}
      onValueChange={setDraft}
      placeholder={placeholder}
      readOnly={readOnly}
      render={<span />}
      value={draft}
    >
      <EditableField
        aria-label={ariaLabel}
        autoFocus={autoFocus}
        className={cn(sizeClassName[size], showsEmptyValue && 'text-muted-foreground', className)}
        data-slot="editable-text"
        emptyValue={emptyValue}
        multiline={multiline}
        type={type}
      />
    </Editable>
  )
}
