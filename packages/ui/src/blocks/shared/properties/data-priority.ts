import {
  type PriorityLevel,
  priorityAppearance,
  priorityLabels,
  priorityLevels,
  priorityRank,
} from '@tc96/ui/lib/vocabulary'
import type { DataOptionAppearance } from './types'

export type DataPriority = Exclude<PriorityLevel, 'none'>

export const dataPriorities: readonly DataPriority[] = priorityLevels.filter(
  (level): level is DataPriority => level !== 'none',
)

export const dataPriorityAppearance: Record<DataPriority, DataOptionAppearance> = priorityAppearance

export const dataPriorityRank: Record<DataPriority, number> = priorityRank

export const defaultDataPriorityLabels: Record<DataPriority, string> = priorityLabels
