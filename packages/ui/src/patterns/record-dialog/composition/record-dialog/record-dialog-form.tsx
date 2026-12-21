'use client'

import { DotsThreeIcon } from '@phosphor-icons/react'
import { formatAmount } from '@tc96/ui/helpers/format'
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from '@tc96/ui/alert-dialog'
import { Button } from '@tc96/ui/button'
import { Menu, MenuCheckboxItem, MenuPopup, MenuTrigger } from '@tc96/ui/menu'
import { useEffect, useRef, useState } from 'react'
import {
  type RecordPropertyRawValue,
  RecordPropertyValue,
} from '../../../properties/composition/record-property-value/record-property-value'
import { moneyPlaceholder, parseNumberPropertyValue } from '../../../properties/display/number/number-value'
import type { PersonPropertyOption } from '../../../properties/display/person/person-property'
import type { RecordPropertyIdOf } from '../../../properties/lib/record-properties-schema'
import {
  isRecordPropertyVisible,
  type RecordPropertyIssue,
  recordPropertyIssue,
  recordPropertyLabel,
} from '../../../properties/lib/record-property-rules'
import { PropertySurface } from '../../../properties/shared/property-surface'
import { RecordGroup } from '../../../record-group/composition/record-group/record-group'
import { RecordGroupRow } from '../../../record-group/composition/record-group-row/record-group-row'
import type { RecordDialogFormProps } from '../../core'
import { useRecordDraft } from '../../hooks/use-record-draft'
import {
  defaultRecordDialogValue,
  formatRecordDialogStepCount,
  type RecordDialogDefinition,
  type RecordDialogProperty,
  type RecordDialogValue,
  recordDialogMenuProperties,
  recordDialogStepProperties,
  recordDialogSteps,
  recordDialogTitleProperty,
  toggleRecordDialogProperty,
  visibleRecordDialogProperties,
} from '../../lib/record-dialog-schema'
import { RecordDialog } from './record-dialog'
import { RecordDialogCreateMore } from './record-dialog-create-more'
import { RecordDialogHeadline } from './record-dialog-headline'
import { RecordDialogBarShell, RecordDialogInlineShell, RecordDialogRowShell } from './record-dialog-shells'

type RuntimeOptions = Readonly<Record<string, readonly PersonPropertyOption[] | undefined>>

type Draft = Record<string, RecordPropertyRawValue>

const trimmed = (value: RecordPropertyRawValue | undefined) => (typeof value === 'string' ? value.trim() : value)

function valuesOf(schema: RecordDialogDefinition, draft: Draft): Draft {
  const empty = defaultRecordDialogValue(schema) as Draft
  const values: Draft = { ...draft }
  for (const property of schema.properties) {
    if (!isRecordPropertyVisible(property, draft)) {
      values[property.id] = empty[property.id] ?? null
    }
  }
  if (!schema.headline) return values
  if ('description' in draft) values.description = trimmed(draft.description) ?? ''
  if (schema.headline.title.kind !== 'money') values.title = trimmed(draft.title) ?? ''
  return values
}

function draftOf<S extends RecordDialogDefinition>(
  schema: S,
  defaultValues: Partial<RecordDialogValue<S>> | undefined,
): Draft {
  return {
    ...defaultRecordDialogValue(schema),
    ...defaultValues,
  } as unknown as Draft
}

/** The dialog of a record, built from a `defineRecordDialog` schema on `RecordDialog`, in its inline shell (values side by side at the foot of the body, under the headline and `children`), its row shell (one labeled row per property, its icon drawn inside the value) or its bar shell (values in a bar over `children`): the title and description headline when the schema has one, the properties shown first (`defaults`, or `defaultVisible`) as `RecordPropertyValue` displays, a menu that adds or removes the others, and the create-more switch when the schema asks for it. A schema with neither headline nor properties renders `children` alone, such as a rename input under `texts.description`. A required title left empty shows `texts.titleRequired` on submit. A money title (`headline.title.kind: 'money'`) takes an amount, shows it in `currency` once it loses focus, checks `min` and `max` on submit and reaches `onCreate` under its `id` (such as `amountCents`) in cents, with no `title`; without a placeholder it shows zero in `currency` (`R$ 0,00`). With `texts.discardTitle`, closing after a change (or while `dirty`) asks first in a COSS `AlertDialog` whose confirm button is destructive. It never saves and never fetches: `onCreate` receives the values, and a rejection shows its message in the dialog. */
export function RecordDialogForm<S extends RecordDialogDefinition>({
  actions,
  bodyWidth,
  children,
  className,
  defaultValues,
  defaultVisible,
  dirty = false,
  displayLabels,
  icons,
  layout = 'inline',
  locale,
  onCreate,
  onOpenChange,
  onVisibleChange,
  open,
  options,
  schema,
  size,
  submitDisabled,
  submitOnModEnter = true,
  texts: textsProp,
  timeZone,
  title,
  titleAncestor,
  today,
  validate,
  variant = schema.variant ?? 'badge',
}: Readonly<RecordDialogFormProps<S>>) {
  const { headline } = schema
  const moneyTitle = recordDialogTitleProperty(headline)
  const titleCurrency = moneyTitle?.kind === 'money' ? (moneyTitle.currency ?? 'BRL') : 'BRL'
  const titleKey = moneyTitle?.id ?? 'title'
  const [typedTitle, setTypedTitle] = useState<string | null>(null)
  const steps = recordDialogSteps(schema)
  const [step, setStep] = useState(0)
  const [attempted, setAttempted] = useState(false)
  const texts = { ...schema.texts, ...textsProp }
  const { draft, latest, reset: resetDraft, update } = useRecordDraft<Draft>(() => draftOf(schema, defaultValues))
  const seed = useRef({ defaultValues, schema })
  seed.current = { defaultValues, schema }
  const seedKey = JSON.stringify(defaultValues ?? null)
  const seededKey = useRef(seedKey)
  const [visible, setVisible] = useState<readonly string[]>(() =>
    visibleRecordDialogProperties(schema, defaultVisible).map((property) => property.id),
  )
  const visibleKey = defaultVisible?.join('\n')
  const [seenVisibleKey, setSeenVisibleKey] = useState(visibleKey)
  if (seenVisibleKey !== visibleKey) {
    setSeenVisibleKey(visibleKey)
    setVisible(visibleRecordDialogProperties(schema, defaultVisible).map((property) => property.id))
  }
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [titleError, setTitleError] = useState<string | null>(null)
  const [createMore, setCreateMore] = useState(false)
  const [confirmingDiscard, setConfirmingDiscard] = useState(false)
  const saved = useRef(false)

  useEffect(() => {
    seededKey.current = seedKey
    if (!open) return
    saved.current = false
    setStep(0)
    setAttempted(false)
    setTypedTitle(null)
    resetDraft(draftOf(seed.current.schema, seed.current.defaultValues))
  }, [open, seedKey, resetDraft])

  const reset = () => {
    resetDraft(draftOf(schema, defaultValues))
    setErrorMessage(null)
    setTitleError(null)
    setTypedTitle(null)
    setStep(0)
    setAttempted(false)
  }

  const currentValues = () => valuesOf(schema, latest.current) as unknown as RecordDialogValue<S>

  const issuesOf = (properties: readonly RecordDialogProperty[], values: Draft): Readonly<Record<string, string>> => {
    const messages: Record<string, string> = {}
    const crossed = (validate?.(valuesOf(schema, values) as unknown as RecordDialogValue<S>) ?? {}) as Readonly<
      Record<string, string | undefined>
    >
    for (const property of properties) {
      if (!isRecordPropertyVisible(property, values)) continue
      const issue: RecordPropertyIssue | null = recordPropertyIssue(property, values[property.id], { today })
      const message = issue ? (texts.issues?.[issue] ?? issue) : crossed[property.id]
      if (message) messages[property.id] = message
    }
    return messages
  }

  const toggle = (id: string, shown: boolean) => {
    const next = toggleRecordDialogProperty(visible, id, shown)
    setVisible(next)
    onVisibleChange?.(next as readonly RecordPropertyIdOf<S>[])
  }

  const grouped = steps.length > 0
  const currentGroup = steps[Math.min(step, steps.length - 1)]
  const lastStep = !grouped || step >= steps.length - 1
  const shown = (
    currentGroup ? recordDialogStepProperties(schema, currentGroup) : visibleRecordDialogProperties(schema, visible)
  ).filter((property) => isRecordPropertyVisible(property, draft))
  const draftIssues = issuesOf(shown, draft)
  const shownIssues = Object.fromEntries(
    Object.entries(draftIssues).filter(([id]) => {
      if (attempted) return true
      const issue = recordPropertyIssue(
        shown.find((property) => property.id === id) as RecordDialogProperty,
        draft[id],
        { today },
      )
      return issue !== null && issue !== 'required'
    }),
  )

  const changed = dirty || JSON.stringify(draft) !== JSON.stringify(draftOf(schema, defaultValues))

  const close = () => {
    onOpenChange(false)
    reset()
  }

  const parseTitle = (text: string) => parseNumberPropertyValue(text, { fractionDigits: 2, locale })

  const formatTitle = (cents: number) => formatAmount(cents / 100, { currency: titleCurrency, locale })

  const shownTitle = (() => {
    const value = draft[titleKey]
    if (!moneyTitle) return typeof value === 'string' ? value : ''
    if (typedTitle !== null) return typedTitle
    return typeof value === 'number' && !Number.isNaN(value) ? formatTitle(value) : ''
  })()

  const titleIssueOf = (value: RecordPropertyRawValue | undefined): string | null => {
    if (moneyTitle) {
      const issue = recordPropertyIssue(moneyTitle, value ?? null, { today })
      if (issue === null) return null
      return issue === 'required'
        ? (texts.titleRequired ?? texts.issues?.required ?? issue)
        : (texts.issues?.[issue] ?? issue)
    }
    return headline?.title.required && value === '' ? (texts.titleRequired ?? '') : null
  }

  const headlineNode = headline ? (
    <div className="grid gap-1">
      <RecordDialogHeadline
        description={typeof draft.description === 'string' ? draft.description : ''}
        descriptionLabel={headline.description?.label}
        descriptionMinHeight
        descriptionPlaceholder={headline.description?.placeholder}
        onDescriptionChange={(description) => update({ description })}
        onTitleBlur={
          moneyTitle
            ? () => {
                if (typedTitle === null) return
                const parsed = parseTitle(typedTitle)
                if (!Number.isNaN(parsed)) setTypedTitle(null)
              }
            : undefined
        }
        onTitleChange={(title) => {
          setTitleError(null)
          if (!moneyTitle) return update({ title })
          setTypedTitle(title)
          update({ [titleKey]: parseTitle(title) })
        }}
        title={shownTitle}
        titleInputMode={moneyTitle ? 'decimal' : undefined}
        titleLabel={headline.title.label}
        titlePlaceholder={
          headline.title.placeholder ?? (moneyTitle ? moneyPlaceholder(titleCurrency, locale) : undefined)
        }
      />
      {titleError ? (
        <p className="text-destructive-foreground text-sm" role="alert">
          {titleError}
        </p>
      ) : null}
    </div>
  ) : undefined

  const propertyValue = (property: RecordDialogProperty) => (
    <RecordPropertyValue
      today={today}
      icons={icons}
      labels={displayLabels}
      locale={locale}
      onValueChange={(value) => update({ [property.id]: value })}
      options={(options as RuntimeOptions | undefined)?.[property.id]}
      property={property}
      showEmptyLabel
      showIcon
      timeZone={timeZone}
      value={draft[property.id] ?? null}
      variant={variant}
    />
  )

  const menu =
    texts.moreProperties && !grouped && schema.properties.length > schema.defaults.length ? (
      <Menu>
        <MenuTrigger
          render={<PropertySurface aria-label={texts.moreProperties} muted render={<button type="button" />} />}
        >
          <DotsThreeIcon aria-hidden />
        </MenuTrigger>
        <MenuPopup align="start">
          {recordDialogMenuProperties(schema, visible).map((property) => (
            <MenuCheckboxItem
              checked={visible.includes(property.id)}
              closeOnClick={false}
              key={property.id}
              onCheckedChange={(checked) => toggle(property.id, checked)}
            >
              {property.label}
            </MenuCheckboxItem>
          ))}
        </MenuPopup>
      </Menu>
    ) : null

  const extra =
    typeof children === 'function' ? children(valuesOf(schema, draft) as unknown as RecordDialogValue<S>) : children
  const lead =
    headlineNode || (extra && !grouped) ? (
      <>
        {headlineNode}
        {grouped ? null : extra}
      </>
    ) : undefined

  const row = (property: RecordDialogProperty) => {
    const message = shownIssues[property.id]
    const messageId = `${schema.key}-${property.id}-issue`
    return (
      <RecordGroupRow key={property.id} label={recordPropertyLabel(property, draft)}>
        <div aria-describedby={message ? messageId : undefined} className="flex min-w-0 flex-col items-start gap-1">
          {propertyValue(property)}
          {message ? (
            <p className="text-destructive-foreground text-sm" id={messageId} role="alert">
              {message}
            </p>
          ) : null}
        </div>
      </RecordGroupRow>
    )
  }

  const values = shown.map((property) => (
    <div className="contents" key={property.id}>
      {propertyValue(property)}
    </div>
  ))

  const previousButton =
    grouped && step > 0 && texts.previous ? (
      <Button
        onClick={() => {
          setAttempted(false)
          setStep(step - 1)
        }}
        size="sm"
        type="button"
        variant="ghost"
      >
        {texts.previous}
      </Button>
    ) : undefined

  const createMoreSwitch =
    lastStep && schema.createMore && texts.createMore ? (
      <RecordDialogCreateMore checked={createMore} label={texts.createMore} onCheckedChange={setCreateMore} />
    ) : undefined

  const body = (() => {
    if (schema.properties.length === 0) return headlineNode ? <RecordDialogInlineShell headline={lead} /> : lead
    if (layout === 'bar') {
      return (
        <RecordDialogBarShell
          bar={
            <>
              {values}
              {menu}
            </>
          }
          headline={headlineNode}
        >
          {extra}
        </RecordDialogBarShell>
      )
    }
    if (currentGroup) {
      return (
        <RecordDialogRowShell headline={lead}>
          {currentGroup.properties.length > 0 ? (
            <RecordGroup collapsible={false} key={currentGroup.id} title={currentGroup.label}>
              {shown.map(row)}
            </RecordGroup>
          ) : null}
          {lastStep ? extra : null}
        </RecordDialogRowShell>
      )
    }
    if (layout === 'row') {
      return (
        <RecordDialogRowShell headline={lead}>
          <RecordGroup collapsible={false}>{shown.map(row)}</RecordGroup>
          {menu ? <div className="flex">{menu}</div> : null}
        </RecordDialogRowShell>
      )
    }
    return (
      <RecordDialogInlineShell headline={lead}>
        {values}
        {menu}
      </RecordDialogInlineShell>
    )
  })()

  return (
    <>
      <RecordDialog
        actions={actions}
        bodyWidth={bodyWidth}
        cancelLabel={texts.cancel}
        className={className}
        description={texts.description}
        errorMessage={errorMessage}
        footerStart={
          previousButton || createMoreSwitch ? (
            <>
              {previousButton}
              {createMoreSwitch}
            </>
          ) : undefined
        }
        footerStatus={
          texts.stepCount && steps.length > 1
            ? formatRecordDialogStepCount(texts.stepCount, step + 1, steps.length)
            : undefined
        }
        keepOpenOnSuccess={createMore}
        onOpenChange={(next) => {
          if (next) return onOpenChange(next)
          if (texts.discardTitle && changed && !saved.current) {
            setConfirmingDiscard(true)
            return
          }
          close()
        }}
        onSubmit={async () => {
          setErrorMessage(null)
          const values = currentValues() as unknown as Draft
          const titleIssue = headline ? titleIssueOf(values[titleKey]) : null
          if (titleIssue !== null) {
            setTitleError(titleIssue)
            return false
          }
          if (Object.keys(issuesOf(shown, latest.current)).length > 0) {
            setAttempted(true)
            return false
          }
          if (!lastStep) {
            setAttempted(false)
            setStep(step + 1)
            return false
          }
          const pending = steps.findIndex(
            (group) => Object.keys(issuesOf(recordDialogStepProperties(schema, group), latest.current)).length > 0,
          )
          if (pending !== -1) {
            setStep(pending)
            setAttempted(true)
            return false
          }
          try {
            await onCreate(values as unknown as RecordDialogValue<S>)
          } catch (error) {
            setErrorMessage(error instanceof Error && error.message ? error.message : (texts.saveFailed ?? null))
            return false
          }
          if (createMore) reset()
          else saved.current = true
          return true
        }}
        open={open}
        size={size}
        stretchBody
        submitDisabled={
          lastStep && submitDisabled
            ? submitDisabled(valuesOf(schema, draft) as unknown as RecordDialogValue<S>)
            : undefined
        }
        submitLabel={lastStep ? texts.submit : (texts.next ?? texts.submit)}
        submitOnModEnter={submitOnModEnter}
        submittingLabel={texts.submitting}
        title={title ?? texts.title}
        titleAncestor={titleAncestor}
      >
        {body}
      </RecordDialog>
      {texts.discardTitle ? (
        <AlertDialog onOpenChange={setConfirmingDiscard} open={confirmingDiscard}>
          <AlertDialogPopup>
            <AlertDialogHeader>
              <AlertDialogTitle>{texts.discardTitle}</AlertDialogTitle>
              {texts.discardDescription ? (
                <AlertDialogDescription>{texts.discardDescription}</AlertDialogDescription>
              ) : null}
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogClose render={<Button size="sm" variant="ghost" />}>{texts.discardCancel}</AlertDialogClose>
              <AlertDialogClose onClick={close} render={<Button size="sm" variant="destructive" />}>
                {texts.discardConfirm}
              </AlertDialogClose>
            </AlertDialogFooter>
          </AlertDialogPopup>
        </AlertDialog>
      ) : null}
    </>
  )
}
