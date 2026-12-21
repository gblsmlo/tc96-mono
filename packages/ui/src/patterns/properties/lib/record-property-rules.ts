import type { RecordProperty, RecordPropertyCondition } from './record-properties-schema'

export type RecordPropertyIssue = 'future' | 'invalid' | 'pattern' | 'range' | 'required'

export type RecordPropertyValues = Readonly<Record<string, unknown>>

export interface RecordPropertyRuleContext {
  readonly today?: string
}

const dayKey = /^\d{4}-\d{2}-\d{2}/

export function isRecordPropertyFilled(value: unknown): boolean {
  if (value === null || value === undefined || value === false) return false
  if (typeof value === 'string') return value.trim() !== ''
  if (Array.isArray(value)) return value.length > 0
  return true
}

export function matchesRecordPropertyCondition(
  condition: RecordPropertyCondition,
  values: RecordPropertyValues,
): boolean {
  const value = values[condition.property]
  if ('filled' in condition) return isRecordPropertyFilled(value)
  if ('equals' in condition) return value === condition.equals
  const count = typeof value === 'string' && value !== '' ? Number(value) : value
  return typeof count === 'number' && count > condition.above
}

export function isRecordPropertyVisible(property: RecordProperty, values: RecordPropertyValues): boolean {
  return !property.visibleWhen || matchesRecordPropertyCondition(property.visibleWhen, values)
}

export function recordPropertyLabel(property: RecordProperty, values: RecordPropertyValues): string {
  return property.labelWhen && matchesRecordPropertyCondition(property.labelWhen.when, values)
    ? property.labelWhen.label
    : property.label
}

function rangeIssue(
  value: number,
  { max, min }: { readonly max?: number; readonly min?: number },
): RecordPropertyIssue | null {
  if (!Number.isSafeInteger(value)) return 'invalid'
  if (min !== undefined && value < min) return 'range'
  if (max !== undefined && value > max) return 'range'
  return null
}

export function recordPropertyIssue(
  property: RecordProperty,
  value: unknown,
  context: RecordPropertyRuleContext = {},
): RecordPropertyIssue | null {
  if (!isRecordPropertyFilled(value)) {
    return property.required ? 'required' : null
  }
  switch (property.kind) {
    case 'money':
    case 'number':
      return typeof value === 'number' ? rangeIssue(value, property) : 'invalid'
    case 'text':
      return property.pattern && typeof value === 'string' && !new RegExp(property.pattern).test(value.trim())
        ? 'pattern'
        : null
    case 'date': {
      if (!property.notAfterToday || !context.today) return null
      const day = typeof value === 'string' ? dayKey.exec(value)?.[0] : null
      const today = dayKey.exec(context.today)?.[0]
      return day && today && day > today ? 'future' : null
    }
    default:
      return null
  }
}

export function recordPropertyIssues(
  properties: readonly RecordProperty[],
  values: RecordPropertyValues,
  context: RecordPropertyRuleContext = {},
): Readonly<Record<string, RecordPropertyIssue>> {
  const issues: Record<string, RecordPropertyIssue> = {}
  for (const property of properties) {
    if (!isRecordPropertyVisible(property, values)) continue
    const issue = recordPropertyIssue(property, values[property.id], context)
    if (issue) issues[property.id] = issue
  }
  return issues
}
