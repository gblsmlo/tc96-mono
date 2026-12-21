'use client'

import { resolveTimeZone } from '@tc96/ui/helpers/date'
import { cn } from '@tc96/ui/lib/cn'
import { type ReactElement, useCallback, useEffect, useRef, useState } from 'react'
import { RecordGroupFilter } from '../../../record-group/composition/record-group-filter/record-group-filter'
import { ChecklistBody } from '../../components/checklist-body'
import { ChecklistHeader } from '../../components/checklist-header'
import { ChecklistAddTrigger, ChecklistTrigger } from '../../components/checklist-trigger'
import { checklistFilterNarrows } from '../../lib/filter'
import { withChecklistError } from '../../lib/report-error'
import { checklistVariants } from '../../lib/variants'
import type { ChecklistProps } from '../../types/index'

/** A controlled checklist of items with a checkbox, an editable or openable title, author and due-date metadata, drag-and-drop ordering and a draft row that creates items. The header can hold a filter trigger and an add trigger. With `emptyState="add-button"` an empty list shows only an add button. The consumer owns the items, the draft title and every change: the pattern never fetches, persists or reorders. */
export function Checklist({
  actions,
  addLabel = 'Adicionar etapas',
  ariaLabel,
  authorOptions = [],
  className,
  creating = false,
  density = 'md',
  emptyState = 'draft',
  filter,
  items,
  locale = 'en-US',
  newItemPlaceholder,
  newItemTitle,
  onCreate,
  onError,
  onItemClick,
  onItemAuthorChange,
  onItemCompletionChange,
  onItemDelete,
  onItemDueDateChange,
  onItemMove,
  onItemRename,
  onNewItemTitleChange,
  readOnly = false,
  showAddAction = false,
  title,
  timeZone = resolveTimeZone(),
  variant = 'card',
  ...props
}: Readonly<ChecklistProps>): ReactElement {
  const [composing, setComposing] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const restoreTriggerFocus = useRef(false)
  const [focusRequest, setFocusRequest] = useState(0)
  const pendingFocus = useRef(false)
  const draftInput = useRef<HTMLInputElement | null>(null)
  const draftInputRef = useCallback((node: HTMLInputElement | null) => {
    draftInput.current = node
    if (node && pendingFocus.current) {
      pendingFocus.current = false
      node.focus()
    }
  }, [])

  useEffect(() => {
    if (!composing && restoreTriggerFocus.current) {
      restoreTriggerFocus.current = false
      triggerRef.current?.focus()
    }
  }, [composing])

  useEffect(() => {
    if (focusRequest === 0 || !draftInput.current) return
    pendingFocus.current = false
    draftInput.current.focus()
  }, [focusRequest])

  if (composing && items.length > 0) setComposing(false)

  const listed = emptyState === 'draft' || items.length > 0 || composing || checklistFilterNarrows(filter)

  const headerActions =
    actions != null || filter != null || showAddAction ? (
      <>
        {actions}
        {filter ? (
          <RecordGroupFilter
            {...filter}
            onFilterValuesChange={withChecklistError(filter.onFilterValuesChange, onError)}
            onSortChange={withChecklistError(filter.onSortChange, onError)}
          />
        ) : null}
        {showAddAction ? (
          <ChecklistAddTrigger
            addLabel={addLabel}
            disabled={readOnly}
            onClick={() => {
              pendingFocus.current = true
              setFocusRequest((current) => current + 1)
            }}
          />
        ) : null}
      </>
    ) : undefined

  return (
    <section
      aria-label={ariaLabel}
      className={cn(checklistVariants({ variant }), className)}
      data-density={density}
      data-readonly={readOnly || undefined}
      data-slot="checklist"
      data-variant={variant}
      {...props}
    >
      {listed ? (
        <>
          <ChecklistHeader
            actions={headerActions}
            completed={items.filter((item) => item.completed).length}
            title={title}
            total={items.length}
          />

          <ChecklistBody
            authorOptions={authorOptions}
            creating={creating}
            density={density}
            draftInputRef={draftInputRef}
            frame={variant}
            items={items}
            locale={locale}
            newItemPlaceholder={newItemPlaceholder}
            newItemTitle={newItemTitle}
            onCreate={withChecklistError(onCreate, onError) ?? onCreate}
            onDraftEscape={
              composing
                ? () => {
                    restoreTriggerFocus.current = true
                    setComposing(false)
                  }
                : undefined
            }
            onDraftLeave={composing ? () => setComposing(false) : undefined}
            onItemAuthorChange={withChecklistError(onItemAuthorChange, onError)}
            onItemClick={withChecklistError(onItemClick, onError)}
            onItemCompletionChange={withChecklistError(onItemCompletionChange, onError) ?? onItemCompletionChange}
            onItemDelete={withChecklistError(onItemDelete, onError)}
            onItemDueDateChange={withChecklistError(onItemDueDateChange, onError)}
            onItemMove={withChecklistError(onItemMove, onError) ?? onItemMove}
            onItemRename={withChecklistError(onItemRename, onError) ?? onItemRename}
            onNewItemTitleChange={withChecklistError(onNewItemTitleChange, onError) ?? onNewItemTitleChange}
            readOnly={readOnly}
            timeZone={timeZone}
          />
        </>
      ) : (
        <ChecklistTrigger
          addLabel={addLabel}
          disabled={readOnly}
          onClick={() => {
            pendingFocus.current = true
            setComposing(true)
          }}
          triggerRef={triggerRef}
        />
      )}
    </section>
  )
}
