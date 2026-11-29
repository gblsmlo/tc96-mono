import type { ActivityChange } from './contract'

// `value` keeps `from`/`to` (closed catalogs: status, priority, phase id); `name` records the field alone.
export type ActivityFieldCatalog<T> = Partial<Record<keyof T & string, 'value' | 'name'>>

type Scalar = string | number | boolean | null

const comparable = (value: unknown) => {
  if (value instanceof Date) return value.getTime()
  if (value !== null && typeof value === 'object') return JSON.stringify(value)
  return value ?? null
}

const isScalar = (value: unknown): value is Scalar =>
  value === null || ['string', 'number', 'boolean'].includes(typeof value)

/** The fields of `catalog` that differ between two versions of a record, in the catalog's order. */
export function diffFields<T extends object>(before: T, after: T, catalog: ActivityFieldCatalog<T>): ActivityChange[] {
  return Object.entries(catalog).flatMap(([field, keep]) => {
    const from = (before as Record<string, unknown>)[field]
    const to = (after as Record<string, unknown>)[field]
    if (comparable(from) === comparable(to)) return []
    if (keep === 'value' && isScalar(from ?? null) && isScalar(to ?? null)) {
      return [{ field, from: (from ?? null) as Scalar, to: (to ?? null) as Scalar }]
    }
    return [{ field }]
  })
}
