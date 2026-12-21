'use client'

import { Button } from '@tc96/ui/button'
import { Form } from '@tc96/ui/form'
import { Kbd } from '@tc96/ui/kbd'
import { Spinner } from '@tc96/ui/spinner'
import { cn } from '@tc96/ui/lib/cn'
import { type FormEvent, type KeyboardEvent, useEffect, useId, useRef, useState } from 'react'
import { DialogShell } from '../../components/dialog-shell'
import type { RecordDialogProps } from '../../core'
import { useSettledAction } from '../../hooks/use-settled-action'
import { recordDialogReadableColumn } from '../../lib/variants'

const FIRST_FIELD = 'input:not([type="hidden"]):not(:disabled), textarea:not(:disabled), select:not(:disabled)'

function useModifierHint(enabled: boolean) {
  const [apple, setApple] = useState(false)

  useEffect(() => {
    if (enabled) setApple(/Mac|iPhone|iPad/.test(navigator.userAgent))
  }, [enabled])

  return apple ? '⌘' : 'Ctrl'
}

/**
 * A dialog for creating a record. Holds the consumer's fields in a form and settles itself from what `onSubmit` returns;
 * fields, validation, the save and the error text stay with the consumer. A confirmation before an action that is hard
 * to undo is an `AlertDialog`.
 */
export function RecordDialog({
  actions,
  bodyWidth = 'fill',
  cancelLabel,
  children,
  className,
  description,
  errorMessage,
  footerStart,
  footerStatus,
  keepOpenOnSuccess = false,
  onOpenChange,
  onSubmit,
  open,
  properties,
  size,
  stretchBody,
  submitDisabled = false,
  submitLabel,
  submitOnModEnter = true,
  submittingLabel,
  title,
  titleAncestor,
}: RecordDialogProps) {
  const formId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const modifier = useModifierHint(submitOnModEnter)
  const { pending, run } = useSettledAction(open, () => {
    if (!keepOpenOnSuccess) return onOpenChange(false)
    formRef.current?.reset()
    formRef.current?.querySelector<HTMLElement>(FIRST_FIELD)?.focus()
  })
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const submitHadFocus = document.activeElement === submitRef.current
    void run(() => onSubmit(event), submitHadFocus ? submitRef.current : null)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (!submitOnModEnter || event.key !== 'Enter') return
    if (!event.metaKey && !event.ctrlKey) return
    event.preventDefault()
    if (pending || submitDisabled) return
    event.currentTarget.requestSubmit()
  }

  const form = (
    <Form
      aria-busy={pending || undefined}
      className={cn(stretchBody && 'flex flex-1 flex-col', bodyWidth === 'readable' && recordDialogReadableColumn)}
      data-body-width={bodyWidth}
      data-slot="record-dialog-form"
      id={formId}
      onKeyDown={handleKeyDown}
      onSubmit={handleSubmit}
      ref={formRef}
    >
      {children}
    </Form>
  )

  return (
    <DialogShell
      actions={actions}
      bodyWidth={bodyWidth}
      className={className}
      description={description}
      dismissible={!pending}
      errorMessage={errorMessage}
      footer={
        <>
          {cancelLabel ? (
            <Button
              data-slot="record-dialog-cancel"
              disabled={pending}
              onClick={() => onOpenChange(false)}
              type="button"
              variant="ghost"
            >
              {cancelLabel}
            </Button>
          ) : null}
          <Button
            aria-keyshortcuts={submitOnModEnter ? 'Meta+Enter Control+Enter' : undefined}
            className={submitOnModEnter ? 'pe-[calc(--spacing(1.5)-1px)]' : undefined}
            data-slot="record-dialog-submit"
            disabled={pending || submitDisabled}
            form={formId}
            ref={submitRef}
            type="submit"
          >
            {pending ? <Spinner aria-hidden="true" /> : null}
            {pending ? (submittingLabel ?? submitLabel) : submitLabel}
            {submitOnModEnter ? (
              <Kbd
                aria-hidden="true"
                className="bg-primary-foreground/16 text-primary-foreground"
                data-slot="record-dialog-submit-hint"
              >
                {modifier} ↵
              </Kbd>
            ) : null}
          </Button>
        </>
      }
      footerStart={footerStart}
      footerStatus={footerStatus}
      formHost={children ? undefined : form}
      onOpenChange={onOpenChange}
      open={open}
      pending={pending}
      properties={properties}
      size={size}
      stretchBody={stretchBody}
      title={title}
      titleAncestor={titleAncestor}
    >
      {children ? form : null}
    </DialogShell>
  )
}
