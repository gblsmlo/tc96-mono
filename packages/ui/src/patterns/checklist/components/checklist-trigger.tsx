'use client'

import { PlusIcon } from '@phosphor-icons/react'
import { Button } from '@tc96/ui/button'
import type { ReactElement, Ref } from 'react'

export function ChecklistTrigger({
  addLabel,
  disabled,
  onClick,
  triggerRef,
}: Readonly<{
  addLabel: string
  disabled: boolean
  onClick: () => void
  triggerRef?: Ref<HTMLButtonElement>
}>): ReactElement {
  return (
    <Button
      data-slot="checklist-trigger"
      disabled={disabled}
      onClick={onClick}
      ref={triggerRef}
      size="sm"
      type="button"
      variant="secondary"
    >
      <PlusIcon aria-hidden="true" />
      {addLabel}
    </Button>
  )
}

export function ChecklistAddTrigger({
  addLabel,
  disabled,
  onClick,
}: Readonly<{
  addLabel: string
  disabled: boolean
  onClick: () => void
}>): ReactElement {
  return (
    <Button
      aria-label={addLabel}
      data-slot="checklist-add-trigger"
      disabled={disabled}
      onClick={onClick}
      size="icon-sm"
      type="button"
      variant="ghost"
    >
      <PlusIcon aria-hidden="true" />
    </Button>
  )
}
