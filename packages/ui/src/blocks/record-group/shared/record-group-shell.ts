import { countActiveRecordGroupFilters, type RecordGroupProps } from '@tc96/ui/patterns/record-group/core'
import type { RecordGroupBlockLabels, RecordGroupBlockProps } from './types'

export function recordGroupShell(
  {
    actionsAlign,
    addItems,
    className,
    defaultOpen,
    error,
    filter,
    loading = false,
    onAdd,
    onOpenChange,
    onViewAll,
    open,
    variant,
  }: RecordGroupBlockProps,
  labels: RecordGroupBlockLabels,
  size: number,
  { count = true }: { count?: boolean } = {},
): RecordGroupProps {
  const filtered = countActiveRecordGroupFilters(filter?.filterValues) > 0

  return {
    actionsAlign,
    add: onAdd
      ? {
          items: addItems,
          label: labels.add,
          onClick: () => onAdd(),
          onSelect: onAdd,
        }
      : undefined,
    className,
    count: count && !loading ? size : undefined,
    defaultOpen,
    empty: !loading && size === 0,
    emptyLabel: filtered ? labels.noMatches : labels.empty,
    error,
    filter: filter
      ? {
          clearLabel: labels.clearFilters,
          filterLabel: labels.filters,
          label: labels.filter,
          sortLabel: labels.sort,
          ...filter,
        }
      : undefined,
    loading,
    loadingLabel: labels.loading,
    onOpenChange,
    open,
    title: labels.title,
    variant,
    viewAll: onViewAll ? { label: labels.viewAll, onClick: onViewAll } : undefined,
  }
}
