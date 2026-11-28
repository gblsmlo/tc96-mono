import { taskInsertSchema, taskSelectSchema, taskUpdateSchema } from '@tc96/database/schemas'
import { z } from 'zod'

// The tasks contract: the Zod schemas of every door (api routes, admin server functions) and the types inferred from
// them. Business rules are added here, on top of the table's schemas.

// `.extend()` replaces the base field, nullability included: a nullable column needs `.nullable()`.
const taskFieldRules = {
  title: z.string().trim().min(1).max(200),
}

export const createTaskBody = taskInsertSchema.pick({ title: true }).extend(taskFieldRules).strict()

// The title, the completed flag, or both. `{}` is refused here, before `set()` throws "No values to set".
// `.refine()` goes last: Zod 4 refuses `.pick()` on a refined schema.
export const updateTaskBody = taskUpdateSchema
  .pick({ title: true, completed: true })
  .extend({ title: taskFieldRules.title, completed: z.boolean() })
  .partial()
  .strict()
  .refine((body) => Object.keys(body).length > 0, { message: 'Send at least one field' })

// Decides which columns leave: the repository reads only its keys. The organization stays out: the caller already
// knows it from its session, and a task never moves between organizations. test/public-fields.test.ts pins the list.
// Never `.strict()`: Elysia would answer an extra field with a 422 that echoes the row.
export const taskResponse = taskSelectSchema.omit({ organizationId: true })

export const listTasksQuery = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(20),
    offset: z.coerce.number().int().min(0).default(0),
  })
  .strict()

export const taskPage = z.object({
  items: z.array(taskResponse),
  total: z.number().int(),
  hasMore: z.boolean(),
})

export type Task = z.infer<typeof taskResponse>
export type CreateTaskBody = z.infer<typeof createTaskBody>
export type UpdateTaskBody = z.infer<typeof updateTaskBody>
export type ListTasksQuery = z.infer<typeof listTasksQuery>
export type TaskPage = z.infer<typeof taskPage>
