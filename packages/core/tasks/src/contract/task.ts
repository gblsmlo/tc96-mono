import {
  taskChecklistItemInsertSchema,
  taskChecklistItemSelectSchema,
  taskChecklistItemUpdateSchema,
  taskInsertSchema,
  taskSelectSchema,
  taskUpdateSchema,
} from '@tc96/database/schemas'
import { richTextSchema } from '@tc96/shared'
import { z } from 'zod'
import { checkCreateTask, checkTaskDates, checklistItemFieldRules, createTaskShape, updateTaskShape } from './query'

// The schemas built on the tables. The keys picked from a table are the keys of the rules in query.ts, and the
// rules replace the generated fields, so the table-free input and the door schema cannot drift. The body is the
// one field narrowed further here: the full Plate rich text, which query.ts cannot import.
const pickOf = <T extends object>(rules: T) =>
  Object.fromEntries(Object.keys(rules).map((key) => [key, true])) as { [K in keyof T]: true }

const body = richTextSchema.nullable()

// The client never sends `organizationId`, `createdByUserId` or `completedAt`: the server adds them after parsing.
export const createTaskBody = taskInsertSchema
  .pick(pickOf(createTaskShape))
  .extend({ ...createTaskShape, body: body.optional() })
  .strict()
  .superRefine(checkCreateTask)

export const updateTaskBody = taskUpdateSchema
  .pick(pickOf(updateTaskShape))
  .extend({ ...updateTaskShape, body: body.optional() })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'Send at least one field' })
  .superRefine(checkTaskDates)

export const checklistItemBody = taskChecklistItemInsertSchema
  .pick(pickOf(checklistItemFieldRules))
  .extend(checklistItemFieldRules)
  .strict()

// `completed` is not a column: the server turns it into `completedAt`.
export const checklistItemPatchBody = taskChecklistItemUpdateSchema
  .pick({ title: true })
  .extend({ title: checklistItemFieldRules.title.optional(), completed: z.boolean().optional() })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'Send at least one field' })

// What leaves: not the workspace key. Never `.strict()`: a 422 would echo the row.
export const taskResponse = taskSelectSchema.omit({ organizationId: true }).extend({ body })

export const checklistItemResponse = taskChecklistItemSelectSchema.omit({ organizationId: true })

export type CreateTaskBody = z.infer<typeof createTaskBody>
export type UpdateTaskBody = z.infer<typeof updateTaskBody>
export type ChecklistItemBody = z.infer<typeof checklistItemBody>
export type ChecklistItemPatchBody = z.infer<typeof checklistItemPatchBody>
export type TaskResponse = z.infer<typeof taskResponse>
export type ChecklistItemResponse = z.infer<typeof checklistItemResponse>
