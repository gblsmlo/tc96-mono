import { DataCollectionRowsSkeleton } from '../shared/collection/data-collection-load-state'

/**
 * Loading placeholder of `Tasks`: skeleton shapes laid out like its content,
 * announced to screen readers with `label`. `Tasks` renders it while `pending`
 * is set.
 */
export function TasksSkeleton({
  label,
}: Readonly<{
  /**
   * Accessible name announced while the skeleton is shown; the block passes
   * `labels.loading`.
   */
  label: string
}>) {
  return (
    <DataCollectionRowsSkeleton
      cells={[
        ['title', 'title'],
        ['tags', 'badge'],
        ['due', 'text'],
        ['kind', 'text'],
        ['assignees', 'avatar'],
        ['priority', 'badge'],
        ['updated', 'text'],
      ]}
      grid="grid-cols-[3.5fr_1.5fr_1.5fr_1.5fr_1.5fr_1.5fr_1.5fr]"
      label={label}
    />
  )
}
