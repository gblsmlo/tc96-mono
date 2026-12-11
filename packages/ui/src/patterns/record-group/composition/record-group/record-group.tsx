'use client'

import { CaretDownIcon } from '@phosphor-icons/react'
import { Card } from '@tc96/ui/card'
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@tc96/ui/collapsible'
import { Skeleton } from '@tc96/ui/skeleton'
import { cn } from '@tc96/ui/lib/cn'
import { Children, type ReactElement, type ReactNode, useId, useState } from 'react'
import { hasRecordGroupActions, RecordGroupActions } from '../../components/record-group-actions'
import type { RecordGroupProps } from '../../core'
import {
  recordGroupClassName,
  recordGroupContentVariants,
  recordGroupHeaderClassName,
  recordGroupPanelClassName,
  recordGroupRowLabelVariants,
  recordGroupRowValueVariants,
  recordGroupRowVariants,
  recordGroupShellClassName,
  recordGroupTitleVariants,
  recordGroupTriggerVariants,
} from '../../lib/variants'
import { RecordGroupLoadingContext } from '../../store/record-group-loading'

const loadingRows = [
  { id: 'first', value: 'w-full' },
  { id: 'second', value: 'w-full' },
  { id: 'third', value: 'w-2/3' },
] as const

const chevronIcon = (
  <CaretDownIcon
    aria-hidden="true"
    className="size-4 shrink-0 -rotate-90 transition-transform group-data-panel-open/trigger:rotate-0"
  />
)

/** A titled, collapsible `section` of rows for a record surface. It holds the count, the `viewAll`, `filter` and `add` header actions, the `loading`, `empty` and `error` states and the footer. Collapse is controlled with `open` or uncontrolled from `defaultOpen`. It sits inside a `RecordPreviewBody` or any column of groups. */
export function RecordGroup({
  actions,
  actionsAlign = 'between',
  add,
  chevron = 'start',
  children,
  className,
  collapsible = true,
  count,
  defaultOpen = true,
  empty: emptyProp = false,
  emptyLabel,
  error,
  filter,
  footer,
  loading = false,
  loadingLabel,
  onOpenChange,
  open,
  title,
  variant = 'plain',
  viewAll,
}: Readonly<RecordGroupProps>): ReactElement {
  const hasError = error !== undefined && error !== null && error !== ''
  const empty = emptyProp && !hasError
  const controlled = open !== undefined
  const titleId = `record-group-title-${useId()}`
  const [internalOpen, setInternalOpen] = useState(defaultOpen && !empty)
  const [wasEmpty, setWasEmpty] = useState(empty)
  if (wasEmpty !== empty) {
    setWasEmpty(empty)
    if (wasEmpty && !controlled) setInternalOpen(true)
  }

  const isOpen = controlled ? open : internalOpen
  const hasChildren = Children.toArray(children).length > 0

  const content = (
    <div
      className={recordGroupContentVariants({
        empty: empty && !loading,
        variant,
      })}
      data-slot="record-group-content"
    >
      {loading ? (
        <output aria-busy="true" aria-label={loadingLabel} className="sr-only" data-slot="record-group-loading" />
      ) : null}
      {hasError ? (
        <p className="text-destructive-foreground text-sm" data-slot="record-group-error" role="alert">
          {error}
        </p>
      ) : null}
      {empty && !loading && emptyLabel ? (
        <p className="text-muted-foreground text-sm" data-slot="record-group-empty">
          {emptyLabel}
        </p>
      ) : null}
      {loading && !hasChildren ? (
        loadingRows.map((row) => (
          <div className={recordGroupRowVariants()} data-slot="record-group-loading-row" key={row.id}>
            <span className={recordGroupRowLabelVariants()}>
              <Skeleton aria-hidden className="h-4 w-20" />
            </span>
            <span className={recordGroupRowValueVariants()}>
              <Skeleton aria-hidden className={cn('h-4', row.value)} />
            </span>
          </div>
        ))
      ) : (
        <RecordGroupLoadingContext.Provider value={loading}>{children}</RecordGroupLoadingContext.Provider>
      )}
    </div>
  )

  const titleText = (
    <>
      <span className="min-w-0 break-words text-start">{title}</span>
      {count !== undefined && count !== null && !loading ? (
        <span className="shrink-0 font-normal text-muted-foreground tabular-nums" data-slot="record-group-count">
          {count}
        </span>
      ) : null}
    </>
  )

  const hasTitle = title !== undefined && title !== null && title !== ''
  const labelledBy = hasTitle ? titleId : undefined
  const hasActions = hasRecordGroupActions({ actions, add, filter, viewAll })

  const header =
    hasTitle || hasActions ? (
      <div
        className={recordGroupHeaderClassName(variant, actionsAlign)}
        data-actions-align={actionsAlign}
        data-slot="record-group-header"
      >
        {hasTitle ? (
          <h2
            className={
              collapsible
                ? 'min-w-0 font-medium text-sm'
                : cn('font-medium text-sm', recordGroupTitleVariants({ variant }))
            }
            id={titleId}
          >
            {collapsible ? (
              <CollapsibleTrigger className={recordGroupTriggerVariants({ variant })}>
                {chevron === 'start' ? chevronIcon : null}
                {titleText}
                {chevron === 'end' ? chevronIcon : null}
              </CollapsibleTrigger>
            ) : (
              titleText
            )}
          </h2>
        ) : null}
        {hasActions ? <RecordGroupActions actions={actions} add={add} filter={filter} viewAll={viewAll} /> : null}
      </div>
    ) : null

  const body = (
    <>
      {variant === 'inset' ? <Card className={recordGroupShellClassName}>{content}</Card> : content}
      {footer && !loading ? (
        <div className="py-2" data-slot="record-group-footer">
          {footer}
        </div>
      ) : null}
    </>
  )

  const shell = (parts: ReactNode) =>
    variant === 'card' ? <Card className={recordGroupShellClassName}>{parts}</Card> : parts

  if (!collapsible)
    return (
      <section
        aria-busy={loading ? 'true' : undefined}
        aria-labelledby={labelledBy}
        className={recordGroupClassName(variant, className)}
        data-empty={empty ? 'true' : undefined}
        data-slot="record-group"
        data-variant={variant}
      >
        {shell(
          <>
            {header}
            <div className={recordGroupPanelClassName(variant)}>{body}</div>
          </>,
        )}
      </section>
    )

  return (
    <Collapsible
      aria-busy={loading ? 'true' : undefined}
      aria-labelledby={labelledBy}
      className={recordGroupClassName(variant, className)}
      data-empty={empty ? 'true' : undefined}
      data-slot="record-group"
      data-variant={variant}
      onOpenChange={(next) => {
        if (!controlled) setInternalOpen(next)
        onOpenChange?.(next)
      }}
      open={isOpen}
      render={<section />}
    >
      {shell(
        <>
          {header}
          <CollapsiblePanel className={recordGroupPanelClassName(variant)} inert={!isOpen}>
            {body}
          </CollapsiblePanel>
        </>,
      )}
    </Collapsible>
  )
}
