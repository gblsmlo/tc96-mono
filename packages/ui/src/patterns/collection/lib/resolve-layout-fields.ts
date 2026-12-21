import type { CollectionDefinition } from '../types/definition'

export interface CollectionListField {
  readonly id: string
  readonly label: string
  readonly width: string | undefined
  readonly size: number | undefined
}

export interface CollectionListFields {
  readonly title: { readonly id: string; readonly label: string } | undefined
  readonly fields: readonly CollectionListField[]
  readonly declared: boolean
}

export function resolveListFields(definition: CollectionDefinition): CollectionListFields {
  const { columns, labels, layouts, record } = definition
  const labelOf = (id: string) => labels.columns[id] ?? id
  const titleColumn = columns.find((column) => column.id === record.label) ?? columns[0]
  const list = layouts.list
  const declared = list !== undefined && list !== true
  const entries = declared
    ? list.fields
    : columns.filter((column) => column.id !== titleColumn?.id).map((column) => ({ id: column.id }))
  return {
    declared,
    fields: entries.map((field) => ({
      id: field.id,
      label: labelOf(field.id),
      size: columns.find((column) => column.id === field.id)?.size,
      width: 'width' in field ? field.width : undefined,
    })),
    title: titleColumn === undefined ? undefined : { id: titleColumn.id, label: labelOf(titleColumn.id) },
  }
}

export interface CollectionKanbanField {
  readonly id: string
  readonly label: string
  readonly interactive: boolean
}

export function resolveKanbanFields(definition: CollectionDefinition): readonly CollectionKanbanField[] {
  const { columns, labels, layouts, record } = definition
  const titleColumn = columns.find((column) => column.id === record.label) ?? columns[0]
  const entries =
    layouts.kanban?.fields ??
    columns.filter((column) => column.id !== titleColumn?.id).map((column) => ({ id: column.id }))
  return entries.map((field) => ({
    id: field.id,
    interactive: 'interactive' in field && field.interactive === true,
    label: labels.columns[field.id] ?? field.id,
  }))
}

export function visibleListFields<F extends { readonly id: string }>(
  fields: readonly F[],
  visibleColumns: readonly string[],
  groupBy: string | null,
): readonly F[] {
  return fields.filter(({ id }) => id !== groupBy && visibleColumns.includes(id))
}
