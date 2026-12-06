import { enVocabularyLabels } from '@tc96/ui/lib/vocabulary'
import type { RecordGroupBlockLabels } from './types'

export const defaultRecordGroupBlockLabels: Omit<RecordGroupBlockLabels, 'empty' | 'title'> = {
  add: 'Add',
  clearFilters: enVocabularyLabels.viewSettings.clearFilters,
  filter: 'Filter',
  filters: 'Filters',
  loading: 'Loading',
  noMatches: 'Nothing matches the filters',
  sort: 'Sort',
  viewAll: 'View all',
}
