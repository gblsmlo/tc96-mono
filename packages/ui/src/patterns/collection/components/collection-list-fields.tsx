import { cn } from '@tc96/ui/lib/cn'
import type { CSSProperties, ReactNode } from 'react'
import { ListRowField } from '../../list-view/components/list-row'
import type { ListViewColumn } from '../../list-view/components/list-view'
import type { CollectionListField } from '../lib/resolve-layout-fields'

const rowMenuWidth = 'w-8 sm:w-7'

function withIcon(icon: ReactNode, label: string): ReactNode {
  return icon === undefined || icon === null ? (
    label
  ) : (
    <span className="inline-flex items-center gap-1.5">
      {icon}
      {label}
    </span>
  )
}

function widthStyle(field: CollectionListField): CSSProperties | undefined {
  return field.width === undefined && field.size !== undefined ? { width: field.size } : undefined
}

export function CollectionListFields({
  fields,
  renderCell,
  rowMenu,
}: Readonly<{
  fields: readonly CollectionListField[]
  renderCell: (id: string) => ReactNode
  rowMenu: ReactNode | undefined
}>): ReactNode {
  if (fields.length === 0 && rowMenu === undefined) return null
  return (
    <ListRowField always columns>
      {fields.map((field) => (
        <span
          className={cn('flex min-w-0 shrink-0', field.width)}
          data-column-id={field.id}
          key={field.id}
          style={widthStyle(field)}
        >
          {renderCell(field.id)}
        </span>
      ))}
      {rowMenu === undefined ? null : (
        <span className={cn('flex shrink-0 justify-end', rowMenuWidth)} data-column-id="actions">
          {rowMenu}
        </span>
      )}
    </ListRowField>
  )
}

export function collectionListColumns({
  actionsLabel,
  fields,
  iconOf,
  rowActions,
  title,
}: Readonly<{
  actionsLabel: string
  fields: readonly CollectionListField[]
  iconOf?: (id: string) => ReactNode
  rowActions: boolean
  title: { readonly id: string; readonly label: string }
}>): ListViewColumn[] {
  const column = (id: string, label: ReactNode, className?: string, style?: CSSProperties) =>
    ({
      always: true,
      'data-column-id': id,
      id,
      label,
      ...(className === undefined ? {} : { className }),
      ...(style === undefined ? {} : { style }),
    }) as ListViewColumn
  return [
    column(title.id, withIcon(iconOf?.(title.id), title.label)),
    ...fields.map((field) =>
      column(field.id, withIcon(iconOf?.(field.id), field.label), field.width, widthStyle(field)),
    ),
    ...(rowActions ? [column('actions', <span className="sr-only">{actionsLabel}</span>, rowMenuWidth)] : []),
  ]
}
