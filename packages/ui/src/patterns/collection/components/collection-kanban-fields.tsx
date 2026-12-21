import type { ReactNode } from 'react'
import { KanbanCardField, KanbanCardFieldLabel, KanbanCardFieldValue } from '../../kanban-card/components/kanban-card'
import type { CollectionKanbanField } from '../lib/resolve-layout-fields'

export function CollectionKanbanFields({
  fields,
  renderCell,
}: Readonly<{
  fields: readonly CollectionKanbanField[]
  renderCell: (id: string) => ReactNode
}>): ReactNode {
  return fields.map((field) => (
    <KanbanCardField data-column-id={field.id} key={field.id}>
      <KanbanCardFieldLabel>{field.label}</KanbanCardFieldLabel>
      <KanbanCardFieldValue interactive={field.interactive}>{renderCell(field.id)}</KanbanCardFieldValue>
    </KanbanCardField>
  ))
}
