import type {
  RecordDialogDefinition,
  RecordDialogFormProps,
  RecordDialogValue,
} from '@tc96/ui/patterns/record-dialog/core'
import type { TaskRecordDialogSchema } from './task-schema-ui'

export type RecordDialogTaskProps<S extends RecordDialogDefinition = TaskRecordDialogSchema> = Omit<
  RecordDialogFormProps<S>,
  'icons' | 'layout' | 'schema' | 'variant'
> & {
  /** The task schema with the app's own properties, built with `extendRecordDialog(taskRecordDialogSchema, …)`; defaults to `taskRecordDialogSchema`. */
  schema?: S
}

export type RecordDialogTaskValues<S extends RecordDialogDefinition = TaskRecordDialogSchema> = RecordDialogValue<S>
