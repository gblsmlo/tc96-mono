'use client'

import { CheckIcon, MinusIcon } from '@phosphor-icons/react'
import type { CellContext, RowData } from '@tanstack/react-table'
import { Badge } from '@tc96/ui/badge'
import { Select, SelectItem, SelectPopup, SelectPrimitive, SelectValue } from '@tc96/ui/select'
import { cn } from '@tc96/ui/lib/cn'
import { formatDate, toStringValue } from '../../collection/shared/lib/format-value'
import { CELL_ALIGN } from '../lib/constants'
import type { DataGridFeatures } from '../lib/data-grid-features'
import type { DataGridColumnMeta, DataGridSelectOption } from '../types'
import { DataGridInputCell } from './data-grid-input-cell'

const optionToLabel = (option: DataGridSelectOption) => option.label
const optionToValue = (option: DataGridSelectOption) => option.value

/**
 * Default cell renderer, chosen by `meta.variant` (`text`, `number`, `select`,
 * `checkbox`, `date`, `badge`). `text`, `number` and `select` cells become
 * editable with `meta.editable` and `onCellValueChange`.
 */
export function DataGridCell<TData extends RowData>({
  context,
}: {
  context: CellContext<DataGridFeatures, TData, unknown>
}) {
  const { column, getValue, row, table } = context
  const meta = (column.columnDef.meta ?? {}) as DataGridColumnMeta
  const variant = meta.variant ?? 'text'
  const align = CELL_ALIGN[meta.align ?? 'start']
  const value = getValue()
  const canEdit = Boolean(meta.editable) && Boolean(table.options.meta?.onDataGridCellValueChange)

  switch (variant) {
    case 'checkbox': {
      const checked = Boolean(value)
      return (
        <span className={cn('flex items-center text-muted-foreground', align)}>
          {checked ? (
            <CheckIcon aria-hidden="true" className="size-4" />
          ) : (
            <MinusIcon aria-hidden="true" className="size-4 opacity-40" />
          )}
          <span className="sr-only">{checked ? 'Marcado' : 'Desmarcado'}</span>
        </span>
      )
    }

    case 'select': {
      const options = meta.options ?? []
      const selectedOption = options.find((option) => option.value === toStringValue(value))
      const onValueChange = table.options.meta?.onDataGridCellValueChange

      if (meta.editable && onValueChange && options.length > 0) {
        const accessibleValue = selectedOption?.label ?? meta.placeholder ?? meta.emptyLabel ?? 'Sem valor'
        return (
          <Select
            itemToStringLabel={optionToLabel}
            itemToStringValue={optionToValue}
            items={options}
            onValueChange={(option) => {
              if (!option) return
              onValueChange({
                columnId: column.id,
                rowId: row.id,
                value: option.value,
              })
            }}
            value={selectedOption ?? null}
          >
            <SelectPrimitive.Trigger
              aria-label={
                meta.getCellLabel
                  ? meta.getCellLabel(meta.label ?? column.id, accessibleValue)
                  : `${meta.label ?? column.id}: ${accessibleValue}`
              }
              data-grid-select-trigger
              render={
                <Badge
                  className="max-w-full"
                  render={<button type="button" />}
                  variant={meta.badgeVariant ?? 'secondary'}
                />
              }
            >
              <SelectValue className="min-w-0" placeholder={meta.placeholder ?? 'Selecionar'} />
            </SelectPrimitive.Trigger>
            <SelectPopup alignItemWithTrigger={false}>
              {options.map((option) => (
                <SelectItem key={option.value} value={option}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectPopup>
          </Select>
        )
      }

      return <span className={cn('block truncate px-1', align)}>{selectedOption?.label ?? toStringValue(value)}</span>
    }

    case 'date': {
      return (
        <span className={cn('block truncate px-1', align)}>
          {formatDate(value, {
            locale: meta.locale,
            timeZone: meta.timeZone,
          })}
        </span>
      )
    }

    case 'badge': {
      if (value === null || value === undefined || value === '') {
        return <span className="px-1 text-muted-foreground/72">{meta.placeholder ?? ''}</span>
      }
      const label = meta.options?.find((option) => option.value === toStringValue(value))?.label ?? toStringValue(value)
      return (
        <span className={cn('flex', align)}>
          <Badge variant={meta.badgeVariant ?? 'secondary'}>{label}</Badge>
        </span>
      )
    }

    case 'number': {
      if (canEdit) return <DataGridInputCell context={context} numeric />
      return <span className={cn('block truncate px-1 tabular-nums', align)}>{toStringValue(value)}</span>
    }

    default: {
      if (canEdit && variant === 'text') {
        return <DataGridInputCell context={context} numeric={false} />
      }
      return <span className={cn('block truncate px-1', align)}>{toStringValue(value)}</span>
    }
  }
}
