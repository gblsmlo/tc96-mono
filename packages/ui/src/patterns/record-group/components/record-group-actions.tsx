'use client'

import { Button } from '@tc96/ui/button'
import type { ReactElement } from 'react'
import { RecordGroupFilter } from '../composition/record-group-filter/record-group-filter'
import type { RecordGroupProps } from '../core'
import { RecordGroupAdd } from './record-group-add'

export function RecordGroupActions({
  actions,
  add,
  filter,
  viewAll,
}: Readonly<Pick<RecordGroupProps, 'actions' | 'add' | 'filter' | 'viewAll'>>): ReactElement {
  return (
    <div className="flex shrink-0 items-center gap-1" data-slot="record-group-actions">
      {actions}
      {viewAll ? (
        <Button data-slot="record-group-view-all" onClick={viewAll.onClick} size="xs" variant="ghost">
          {viewAll.label}
        </Button>
      ) : null}
      {filter ? <RecordGroupFilter {...filter} /> : null}
      {add ? <RecordGroupAdd {...add} /> : null}
    </div>
  )
}

export const hasRecordGroupActions = ({
  actions,
  add,
  filter,
  viewAll,
}: Pick<RecordGroupProps, 'actions' | 'add' | 'filter' | 'viewAll'>) => Boolean(actions || add || filter || viewAll)
