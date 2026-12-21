'use client'

import { ListChecksIcon } from '@phosphor-icons/react'
import { Menu, MenuItem, MenuPopup, MenuTrigger } from '@tc96/ui/menu'
import { type ReactNode, useState } from 'react'
import { Checklist } from '../../checklist/composition/checklist/checklist'
import type { ChecklistItem } from '../../checklist/types'
import { KanbanCardActionButton, KanbanCardControl } from '../../kanban-card/components/kanban-card'
import { RecordDialog } from '../../record-dialog/composition/record-dialog/record-dialog'
import {
  CollectionSubRecordCreateDialog,
  type CollectionSubRecordCreateTexts,
  type CollectionSubRecordDraft,
  type CollectionSubRecordField,
  type CollectionSubRecordFieldRenderer,
} from './collection-sub-record-create-dialog'

export interface CollectionKanbanSubRecordsTexts extends CollectionSubRecordCreateTexts {
  readonly addSubRecord: string
  readonly close: string
  readonly viewSubRecords: string
}

const ignore = () => undefined

export function CollectionKanbanSubRecords({
  countsCompleted,
  createFields,
  items,
  label,
  onCompletedChange,
  onCreate,
  onOpen,
  onQuickCreate,
  parentLabel,
  renderField,
  texts,
}: Readonly<{
  countsCompleted: boolean
  createFields: readonly CollectionSubRecordField[]
  items: readonly ChecklistItem[]
  label: string
  onCompletedChange: ((id: string, completed: boolean) => void) | undefined
  onCreate: (draft: CollectionSubRecordDraft) => void
  onOpen: (id: string) => void
  onQuickCreate: (title: string, completed: boolean) => void
  parentLabel: string
  renderField: CollectionSubRecordFieldRenderer
  texts: CollectionKanbanSubRecordsTexts
}>): ReactNode {
  const [dialog, setDialog] = useState<'create' | 'view' | null>(null)
  const [itemDraft, setItemDraft] = useState('')
  const done = items.filter((item) => item.completed).length

  const close = () => {
    setDialog(null)
    setItemDraft('')
  }

  return (
    <KanbanCardControl data-slot="collection-kanban-sub-records">
      <Menu>
        <MenuTrigger render={<KanbanCardActionButton aria-label={label} />}>
          <ListChecksIcon aria-hidden="true" className="size-3.5" />
          <span className="tabular-nums">{countsCompleted ? `${done}/${items.length}` : items.length}</span>
        </MenuTrigger>
        <MenuPopup align="start">
          <MenuItem onClick={() => setDialog('create')}>{texts.createSubRecord}</MenuItem>
          <MenuItem onClick={() => setDialog('view')}>{texts.viewSubRecords}</MenuItem>
        </MenuPopup>
      </Menu>
      <RecordDialog
        onOpenChange={(open) => {
          if (!open) close()
        }}
        onSubmit={() => true}
        open={dialog === 'view'}
        submitLabel={texts.close}
        title={parentLabel}
      >
        <Checklist
          ariaLabel={label}
          items={items}
          newItemPlaceholder={texts.addSubRecord}
          newItemTitle={itemDraft}
          onCreate={(created, completed) => {
            onQuickCreate(created, completed)
            setItemDraft('')
          }}
          onItemClick={(item) => onOpen(item.id)}
          onItemCompletionChange={onCompletedChange ?? ignore}
          onItemMove={ignore}
          onItemRename={ignore}
          onNewItemTitleChange={setItemDraft}
          readOnly={onCompletedChange === undefined}
          variant="plain"
        />
      </RecordDialog>
      <CollectionSubRecordCreateDialog
        createFields={createFields}
        onCreate={onCreate}
        onOpenChange={(open) => {
          if (!open) close()
        }}
        open={dialog === 'create'}
        parentLabel={parentLabel}
        renderField={renderField}
        texts={texts}
      />
    </KanbanCardControl>
  )
}
