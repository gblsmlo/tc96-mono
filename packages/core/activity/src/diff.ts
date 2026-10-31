import type { ActivityChange } from './contract'

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

// Deep equality for what a field can hold: scalars, dates, lists and plain objects (a Plate body, a tag list).
function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime()
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((item, i) => same(item, b[i]))
  if (isObject(a) && isObject(b)) {
    const keys = Object.keys(a)
    return keys.length === Object.keys(b).length && keys.every((key) => key in b && same(a[key], b[key]))
  }
  return false
}

// The fields of `fields` whose value differs between the two objects, with `from` and `to`. Equal objects give `[]`,
// and an update that changes nothing records nothing (AC-38).
export function diffChanges<T>(before: T, after: T, fields: readonly (keyof T)[]): ActivityChange[] {
  const changes: ActivityChange[] = []
  for (const field of fields) {
    if (!same(before[field], after[field])) {
      changes.push({ field: String(field), from: before[field], to: after[field] })
    }
  }
  return changes
}
