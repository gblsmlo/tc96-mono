import { cn } from '@tc96/ui/lib/cn'
import { type ReactNode, useLayoutEffect } from 'react'
import { useDelayedBusy } from '../shared/hooks/use-delayed-busy'
import { useCollectionBusyReporter } from '../store/collection-busy'

/** Whether a collection is reloading: records are being read while some are already on screen. With no records the collection is loading for the first time and draws skeleton rows instead. */
export const isCollectionReloading = (loading: boolean | undefined, recordCount: number) =>
  Boolean(loading) && recordCount > 0

/** The layout while it reloads: the records already read stay on screen, marked busy and out of reach of the pointer and the keyboard at once, so no row action or bulk action fires, and a polite live region next to them says `label`. The records dim only once the reload has lasted 300 ms, and stay dimmed for at least 300 ms, so a quick reload never blinks. Always mounted, so the layout never remounts. */
export function CollectionLayoutReloading({
  children,
  label,
  reloading,
}: Readonly<{
  /** The layout drawn with the records already read. */
  children: ReactNode
  /** Text a screen reader announces while the collection reloads. */
  label: string
  /** Whether newer records are being read. */
  reloading: boolean
}>) {
  const dimmed = useDelayedBusy(reloading)

  return (
    <>
      <div
        aria-busy={reloading || undefined}
        className={cn(
          'flex min-h-0 min-w-0 flex-1 flex-col transition-opacity motion-reduce:transition-none',
          reloading && 'pointer-events-none',
          dimmed && 'opacity-60',
        )}
        data-reloading={dimmed ? '' : undefined}
        data-slot="collection-layout-reloading"
        inert={reloading || undefined}
      >
        {children}
      </div>
      <output aria-live="polite" className="sr-only" data-slot="collection-layout-reloading-status">
        {reloading ? label : null}
      </output>
    </>
  )
}

/** Renders nothing; while it is mounted (the `Suspense` fallback) the collection counts as busy. */
export function CollectionLayoutPendingMarker() {
  const reporter = useCollectionBusyReporter()

  useLayoutEffect(() => {
    reporter?.setCodePending(true)
    return () => reporter?.setCodePending(false)
  }, [reporter])

  return null
}

/** Reports the `loading` of the outlet to the collection's busy state. */
export function useReportCollectionLoading(loading: boolean) {
  const reporter = useCollectionBusyReporter()

  useLayoutEffect(() => {
    reporter?.setLoading(loading)
    return () => reporter?.setLoading(false)
  }, [loading, reporter])
}
