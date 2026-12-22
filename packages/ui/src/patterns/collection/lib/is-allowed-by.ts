import type { CollectionWhen } from '../types/definition'

export function isAllowedBy(when: CollectionWhen | undefined, record: object): boolean {
  if (when === undefined) return true
  const fields = record as Readonly<Record<string, unknown>>
  return Object.entries(when).every(([field, value]) => fields[field] !== !value)
}
