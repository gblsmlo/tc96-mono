import { countActiveRecordGroupFilters, type RecordGroupFilterProps } from '../../record-group/core'

export function checklistFilterNarrows(filter: RecordGroupFilterProps | undefined): boolean {
  return countActiveRecordGroupFilters(filter?.filterValues) > 0
}
