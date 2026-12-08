import { Button } from '@tc96/ui/button'
import { ScrollArea } from '@tc96/ui/scroll-area'
import { useId } from 'react'

import type { KanbanColumnOption } from '../types'

/** Props of `KanbanColumnSelector`. */
export interface KanbanColumnSelectorProps {
  /** Columns to choose from. */
  columns: KanbanColumnOption[]
  /** Helper text under the selector. */
  hint?: string
  /** Id of the selector element. */
  id?: string
  /** Accessible name of the selector. */
  label?: string
  /** Id of the selected column. */
  value: string
  /** Called with the id of the chosen column. */
  onValueChange: (value: string) => void
}

/** Column picker the board shows below `md`. */
export function KanbanColumnSelector({
  columns,
  hint,
  id,
  label = 'Coluna',
  value,
  onValueChange,
}: KanbanColumnSelectorProps) {
  const generatedId = useId()
  const selectorId = id ?? `kanban-column-${generatedId}`

  return (
    <div className="md:hidden">
      <div className="mb-1.5 font-medium text-muted-foreground text-xs" id={`${selectorId}-label`}>
        {label}
      </div>
      <ScrollArea aria-labelledby={`${selectorId}-label`} className="h-9" scrollFade>
        <div className="flex w-max gap-1">
          {columns.map((column) => {
            const selected = column.value === value
            return (
              <Button
                aria-pressed={selected}
                data-kanban-column-option={column.value}
                key={column.value}
                onClick={() => onValueChange(column.value)}
                size="sm"
                variant={selected ? 'secondary' : 'ghost'}
              >
                {column.label}
              </Button>
            )
          })}
        </div>
      </ScrollArea>
      {hint ? <p className="mt-2 text-muted-foreground text-xs">{hint}</p> : null}
    </div>
  )
}
