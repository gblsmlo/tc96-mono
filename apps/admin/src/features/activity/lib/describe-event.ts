import type { ActivityChange, ActivityEventResponse } from '@tc96/activity/contract'
import {
  ACTIVITY_EMPTY_VALUE,
  ACTIVITY_SYSTEM_ACTOR,
  ACTIVITY_TIME_ZONE,
  actionLabels,
  fieldLabels,
  RICH_CHANGED_LABEL,
  RICH_FIELDS,
  valueLabels,
} from '../config/messages'
import type { ActivityTarget } from './target'

const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/

/** "30 de outubro de 2026 09:00", in the trail's zone. */
export const formatInstant = (instant: Date): string =>
  new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeStyle: 'short', timeZone: ACTIVITY_TIME_ZONE }).format(
    instant,
  )

/** A stored value as a line of pt-BR text: dates as instants, closed values by their label, empty as "vazio". */
export function formatValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return ACTIVITY_EMPTY_VALUE
  if (value instanceof Date) return formatInstant(value)
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não'
  if (typeof value === 'string') {
    if (ISO_INSTANT.test(value) && !Number.isNaN(Date.parse(value))) return formatInstant(new Date(value))
    return valueLabels[value] ?? value
  }
  if (typeof value === 'number') return String(value)
  if (Array.isArray(value)) return value.length === 0 ? ACTIVITY_EMPTY_VALUE : value.map(formatValue).join(', ')
  return RICH_CHANGED_LABEL
}

export type DescribedChange = { field: string; label: string; from?: string; to?: string }

export type DescribedEvent = {
  id: number
  /** "Alterado", or "Documento anexado: contrato.pdf" for a document's event. */
  title: string
  actor: string
  at: Date
  changes: DescribedChange[]
}

const labelOf = (type: ActivityTarget['type'], field: string): string => {
  const labels: Readonly<Record<string, string>> =
    type in fieldLabels ? fieldLabels[type as keyof typeof fieldLabels] : {}
  return labels[field] ?? field
}

function describeChange(type: ActivityTarget['type'], change: ActivityChange): DescribedChange {
  const label = labelOf(type, change.field)
  // A rich-text field's two sides are documents: only the fact that it changed is shown.
  if (RICH_FIELDS.has(change.field)) return { field: change.field, label }
  return { field: change.field, label, from: formatValue(change.from), to: formatValue(change.to) }
}

/** One event as the trail shows it: who, when, what, and the fields that changed with their pt-BR labels. */
export function describeEvent(event: ActivityEventResponse, type: ActivityTarget['type']): DescribedEvent {
  const known = (actionLabels as Readonly<Record<string, string>>)[event.action] ?? event.action
  return {
    id: event.id,
    title: event.documentName ? `${known}: ${event.documentName}` : known,
    actor: event.actor?.name ?? ACTIVITY_SYSTEM_ACTOR,
    at: new Date(event.at),
    changes: event.changes.map((change) => describeChange(type, change)),
  }
}
