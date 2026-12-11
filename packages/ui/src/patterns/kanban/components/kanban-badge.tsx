import { Badge } from '@tc96/ui/badge'
import { cn } from '@tc96/ui/lib/cn'
import type { ReactNode } from 'react'

/** Props of `KanbanBadge`. */
export interface KanbanBadgeProps {
  /** Badge content, usually a count. */
  children: ReactNode
  /** Classes merged after the badge classes. */
  className?: string
  /** Accepted for compatibility and ignored. */
  tone?: 'muted' | 'neutral' | 'primary'
}

/** A count badge for a column header. */
export function KanbanBadge({ children, className, tone: _tone = 'neutral' }: KanbanBadgeProps) {
  return (
    <Badge className={cn('tabular-nums', className)} variant="secondary">
      {children}
    </Badge>
  )
}
