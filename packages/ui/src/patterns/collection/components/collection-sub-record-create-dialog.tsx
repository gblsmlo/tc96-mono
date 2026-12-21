'use client'

import { type ReactNode, useState } from 'react'
import { RecordDialog } from '../../record-dialog/composition/record-dialog/record-dialog'
import { RecordDialogHeadline } from '../../record-dialog/composition/record-dialog/record-dialog-headline'
import { RecordDialogRowShell } from '../../record-dialog/composition/record-dialog/record-dialog-shells'
import { RecordGroupRow } from '../../record-group/composition/record-group-row/record-group-row'

export interface CollectionSubRecordDraft {
  readonly description?: string
  readonly title: string
  readonly values: Readonly<Record<string, unknown>>
}

export interface CollectionSubRecordField {
  readonly id: string
  readonly label: string
}

export interface CollectionSubRecordCreateTexts {
  readonly cancel: string
  readonly createSubRecord: string
  readonly newSubRecord: string
  readonly subRecordDescription: string
  readonly subRecordTitle: string
}

export type CollectionSubRecordFieldRenderer = (
  id: string,
  values: Readonly<Record<string, unknown>>,
  onChange: (field: string, value: unknown) => void,
) => ReactNode

export function CollectionSubRecordCreateDialog({
  createFields,
  onCreate,
  onOpenChange,
  open,
  parentLabel,
  renderField,
  texts,
}: Readonly<{
  createFields: readonly CollectionSubRecordField[]
  onCreate: (draft: CollectionSubRecordDraft) => void
  onOpenChange: (open: boolean) => void
  open: boolean
  parentLabel: string
  renderField: CollectionSubRecordFieldRenderer
  texts: CollectionSubRecordCreateTexts
}>): ReactNode {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [values, setValues] = useState<Readonly<Record<string, unknown>>>({})

  const changeOpen = (next: boolean) => {
    if (!next) {
      setTitle('')
      setDescription('')
      setValues({})
    }
    onOpenChange(next)
  }
  const changeValue = (field: string, value: unknown) => setValues((current) => ({ ...current, [field]: value }))

  return (
    <RecordDialog
      cancelLabel={texts.cancel}
      onOpenChange={changeOpen}
      onSubmit={() => {
        const trimmed = description.trim()
        onCreate({
          ...(trimmed === '' ? {} : { description: trimmed }),
          title: title.trim(),
          values,
        })
        return true
      }}
      open={open}
      stretchBody
      submitDisabled={title.trim() === ''}
      submitLabel={texts.createSubRecord}
      title={texts.newSubRecord}
      titleAncestor={parentLabel}
    >
      <RecordDialogHeadline
        description={description}
        descriptionLabel={texts.subRecordDescription}
        descriptionMinHeight
        descriptionPlaceholder={texts.subRecordDescription}
        onDescriptionChange={setDescription}
        onTitleChange={setTitle}
        title={title}
        titleLabel={texts.subRecordTitle}
        titlePlaceholder={texts.subRecordTitle}
      />
      {createFields.length > 0 ? (
        <RecordDialogRowShell>
          {createFields.map((field) => (
            <RecordGroupRow key={field.id} label={field.label}>
              {renderField(field.id, values, changeValue)}
            </RecordGroupRow>
          ))}
        </RecordDialogRowShell>
      ) : null}
    </RecordDialog>
  )
}
