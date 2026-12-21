'use client'

import { Text } from '@tc96/ui/text'
import type { ReactElement, ReactNode } from 'react'
import { ChecklistCount } from './checklist-count'

export function ChecklistHeader({
  actions,
  completed,
  title,
  total,
}: Readonly<{
  actions?: ReactNode
  completed: number
  title: ReactNode
  total: number
}>): ReactElement | null {
  if (title == null && actions == null) return null

  return (
    <div className="flex items-center gap-2" data-slot="checklist-header">
      {title == null ? null : (
        <Text size="sm" weight="medium">
          {title}
        </Text>
      )}
      {title != null && total > 0 ? <ChecklistCount completed={completed} meter total={total} /> : null}
      {actions == null ? null : <div className="ml-auto flex items-center gap-1">{actions}</div>}
    </div>
  )
}
