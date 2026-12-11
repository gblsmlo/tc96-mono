import { cn } from '@tc96/ui/lib/cn'
import type { ReactElement } from 'react'
import type { RecordGroupMetricsProps } from '../../core'
import { recordGroupMetricsVariants } from '../../lib/variants'

/** A grid of `RecordGroupMetric` tiles in one or two columns. */
export function RecordGroupMetrics({
  children,
  className,
  columns = 2,
}: Readonly<RecordGroupMetricsProps>): ReactElement {
  return (
    <div className={cn(recordGroupMetricsVariants({ columns }), className)} data-slot="record-group-metrics">
      {children}
    </div>
  )
}
