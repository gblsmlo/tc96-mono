'use client'

import { Collection } from '@tc96/ui/patterns/collection/composition/collection/collection'
import type { CollectionDefinition } from '@tc96/ui/patterns/collection/core'
import type { CollectionParts, CollectionProps } from '@tc96/ui/patterns/collection/parts'
import { type ReactNode, useMemo } from 'react'
import { tasksRowOf } from './options'
import { tasksDefinition } from './tasks-definition'
import { tasksParts } from './tasks-parts'
import type { TasksPartsOptions, TasksTag, TasksTask } from './types'

export type TasksProps<D extends CollectionDefinition = typeof tasksDefinition> = Omit<
  CollectionProps<D, TasksPartsOptions>,
  'definition' | 'parts' | 'records'
> & {
  /** Overrides the default `tasksDefinition` definition, typically produced with `extendCollection`. */
  definition?: D
  /** Overrides the default `tasksParts` map, typically produced with `defineCollectionParts`. */
  parts?: CollectionParts<NoInfer<D>, TasksPartsOptions>
  /** The people and projects (`kinds`) the cells, filters and bulk actions offer. The Projeto and Responsáveis bulk actions also offer "Sem projeto" and "Sem responsável" first: a run reports `choice: 'none'`, which clears the field. */
  catalogs?: CollectionProps<D, TasksPartsOptions>['catalogs']
  /** The tag catalog: the tags a task shows and the Tags picker offers. */
  tags?: readonly TasksTag[]
  /** Draws a toggle before each title that reports an `edit` of `status`: `done`, or `todo` when the task is already done. Tasks2 sets it. */
  completable?: boolean
  /** ISO instant Atualizada measures today against; defaults to the time of the render. */
  now?: string
  /** The page to show. A sub-task checklist toggle reaches `onAction` as an `edit` of `status`, `done` when checked and `todo` when cleared. */
  records: readonly TasksTask[]
}

/** The tasks as Lista, Kanban or Tabela, built on `Collection` with `tasksDefinition` and `tasksParts` by default; `tags` and `now` reach the cells through the parts options. With a definition extended by `add.subRecords` on `subtasks` (Tasks2), a task shows its sub-tasks. Controlled: it never fetches, filters, sorts, pages or edits tasks. */
export function Tasks<const D extends CollectionDefinition = typeof tasksDefinition>(props: TasksProps<D>): ReactNode {
  const { catalogs, completable, definition, now, onAction, parts, records, tags, ...rest } =
    props as unknown as TasksProps<typeof tasksDefinition>
  const activeDefinition = definition ?? tasksDefinition
  const { noKind, unassigned } = activeDefinition.texts
  const choiceCatalogs = useMemo(
    () => ({
      ...catalogs,
      assigneeChoices: [{ id: 'none', label: unassigned }, ...(catalogs?.people ?? [])],
      kindChoices: [{ id: 'none', label: noKind }, ...(catalogs?.kinds ?? [])],
    }),
    [catalogs, noKind, unassigned],
  )
  const base = parts ?? tasksParts
  const mountedParts = useMemo(
    () => ({
      ...base,
      options: {
        ...base.options,
        completable,
        now,
        tags: tags ?? base.options.tags,
      },
    }),
    [base, completable, now, tags],
  )
  const rows = useMemo(() => records.map(tasksRowOf), [records])
  const mounted = {
    ...rest,
    catalogs: choiceCatalogs,
    definition: activeDefinition,
    onAction: onAction
      ? (action: Parameters<typeof onAction>[0]) => {
          const edit = action as {
            field?: string
            id?: string
            type: string
            value?: unknown
          }
          onAction(
            edit.type === 'edit' && edit.field === 'completed'
              ? ({
                  type: 'edit',
                  id: edit.id,
                  field: 'status',
                  value: edit.value ? 'done' : 'todo',
                } as typeof action)
              : action,
          )
        }
      : undefined,
    parts: mountedParts,
    records: rows,
  } as unknown as CollectionProps<typeof tasksDefinition, TasksPartsOptions>
  return <Collection {...mounted} />
}
