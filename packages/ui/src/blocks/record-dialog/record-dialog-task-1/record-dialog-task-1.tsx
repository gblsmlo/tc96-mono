'use client'

import { RecordDialogForm } from '@tc96/ui/patterns/record-dialog/composition/record-dialog/record-dialog-form'
import type { RecordDialogDefinition } from '@tc96/ui/patterns/record-dialog/core'
import { visibilityIcons } from '@tc96/ui/lib/vocabulary'
import { resolveRecordDialogTaskDisplayLabels } from '../shared/task-labels'
import { type TaskRecordDialogSchema, taskRecordDialogSchema } from '../shared/task-schema-ui'
import type { RecordDialogTask1Props } from './types'

/** The create dialog of a task with one labeled row per property: `RecordDialogForm` in its row layout, drawn from `taskRecordDialogSchema` (`shared/task-schema-ui.ts`), each value a `badge` with the property icon inside it. Status, Responsáveis and Prioridade show first; the menu adds Prazo, Projeto, Tags and Visibilidade, and `onVisibleChange` reports the choice so the app can store it. Labels and icons come from the vocabulary; texts are pt-BR. It never saves and never fetches: `onCreate` receives the values, with the field names of a `TasksTask`. An app adds, changes or removes properties with `extendRecordDialog(taskRecordDialogSchema, …)` and passes the result to `schema`, never by editing the copy; `onCreate` then receives the values of that schema. */
export function RecordDialogTask1<S extends RecordDialogDefinition = TaskRecordDialogSchema>({
  displayLabels,
  locale = 'pt-BR',
  schema,
  titleAncestor = 'Tarefas',
  ...props
}: Readonly<RecordDialogTask1Props<S>>) {
  return (
    <RecordDialogForm
      {...props}
      displayLabels={resolveRecordDialogTaskDisplayLabels(displayLabels)}
      icons={visibilityIcons}
      layout="row"
      locale={locale}
      schema={schema ?? (taskRecordDialogSchema as unknown as S)}
      titleAncestor={titleAncestor}
      variant="badge"
    />
  )
}
