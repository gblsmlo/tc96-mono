'use client'

import { PlusIcon } from '@phosphor-icons/react'
import { Checkbox } from '@tc96/ui/checkbox'
import { InputPrimitive } from '@tc96/ui/input'
import type { ReactElement, Ref } from 'react'
import {
  type ChecklistDensity,
  type ChecklistFrame,
  checklistCheckboxVariants,
  checklistDraftInputVariants,
  checklistItemVariants,
} from '../lib/variants'
import type { ChecklistProps } from '../types/index'
import { ChecklistItemCard } from './checklist-item-card'

export function ChecklistDraftRow({
  callToAction,
  creating,
  density,
  inputRef,
  variant,
  onCreate,
  onEscape,
  onLeave,
  onTitleChange,
  placeholder = 'Adicionar uma nova etapa',
  title,
}: Readonly<{
  callToAction: boolean
  creating: boolean
  density: ChecklistDensity
  inputRef?: Ref<HTMLInputElement>
  variant: ChecklistFrame
  onCreate: ChecklistProps['onCreate']
  onEscape?: () => void
  onLeave?: () => void
  onTitleChange: ChecklistProps['onNewItemTitleChange']
  placeholder?: string
  title: string
}>): ReactElement {
  const normalizedTitle = title.trim()
  const actionable = normalizedTitle.length > 0 && !creating
  const create = (completed: boolean) => {
    if (actionable) onCreate(normalizedTitle, completed)
  }

  return (
    <li className={checklistItemVariants({ variant })} data-slot="checklist-draft-item">
      <div className="col-span-full grid grid-cols-subgrid">
        <ChecklistItemCard
          action={null}
          density={density}
          variant={variant}
          checkbox={
            callToAction ? (
              <PlusIcon aria-hidden="true" className="size-4 text-muted-foreground" />
            ) : (
              <Checkbox
                aria-label="Concluir novo item"
                checked={false}
                className={checklistCheckboxVariants({ density })}
                disabled={!actionable}
                onCheckedChange={(checked) => {
                  if (checked === true) create(true)
                }}
              />
            )
          }
          title={
            <InputPrimitive
              aria-label="Novo item"
              className={checklistDraftInputVariants({ density })}
              disabled={creating}
              onBlur={(event) => {
                if (!onLeave || normalizedTitle.length > 0) return
                const root = event.currentTarget.closest('[data-slot="checklist"]')
                const next = event.relatedTarget
                if (next instanceof Node && root?.contains(next)) return
                onLeave()
              }}
              onChange={(event) => onTitleChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                  event.preventDefault()
                  create(false)
                }
                if (event.key === 'Escape' && normalizedTitle.length === 0) {
                  onEscape?.()
                }
              }}
              placeholder={placeholder}
              ref={inputRef}
              type="text"
              value={title}
            />
          }
        />
      </div>
    </li>
  )
}
