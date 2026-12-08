import { DataCollectionRowsSkeleton } from '../shared/collection/data-collection-load-state'

/** Loading placeholder of `Documents`, shown while `pending`; renders the shape of its content with no data. */
export function DocumentsSkeleton({
  label,
}: Readonly<{
  /** Accessible name of the element. */
  label: string
}>) {
  return (
    <DataCollectionRowsSkeleton
      cells={[
        ['name', 'title'],
        ['type', 'badge'],
        ['linkedTo', 'text'],
        ['access', 'badge'],
        ['createdBy', 'avatar'],
        ['createdAt', 'text'],
        ['size', 'text'],
      ]}
      grid="grid-cols-[3fr_1.5fr_2fr_1.5fr_1.5fr_1fr_1fr]"
      label={label}
    />
  )
}
