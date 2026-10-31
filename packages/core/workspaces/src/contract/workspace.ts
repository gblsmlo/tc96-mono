import {
  memberSelectSchema,
  memberUpdateSchema,
  organizationInsertSchema,
  organizationSelectSchema,
  organizationUpdateSchema,
  userSelectSchema,
} from '@tc96/database/schemas'
import { z } from 'zod'
import { memberFieldRules, renameWorkspaceInput, workspaceFieldRules, workspaceRoles } from './query'

// The schemas built on the tables. The keys picked from a table are the keys of the rules in query.ts, and
// the rules replace the generated fields, so the table-free input and the door schema cannot drift.
const pickOf = <T extends object>(rules: T) =>
  Object.fromEntries(Object.keys(rules).map((key) => [key, true])) as { [K in keyof T]: true }

export const createWorkspaceBody = organizationInsertSchema
  .pick(pickOf(workspaceFieldRules))
  .extend(workspaceFieldRules)
  .strict()

export const renameWorkspaceBody = organizationUpdateSchema
  .pick(pickOf(renameWorkspaceInput.shape))
  .extend(renameWorkspaceInput.shape)
  .strict()

export const memberRoleBody = memberUpdateSchema.pick(pickOf(memberFieldRules)).extend(memberFieldRules).strict()

// What leaves: no id of the creator, no creation time. Never `.strict()`: a 422 would echo the row.
export const workspaceResponse = organizationSelectSchema.pick({ id: true, name: true, slug: true })

export const memberResponse = memberSelectSchema.pick({ id: true, role: true, archivedAt: true }).extend({
  user: userSelectSchema.pick({ id: true, name: true, email: true }),
})

// The four answers of the access decision (ADR-0001 §4).
export const workspaceAccess = z.discriminatedUnion('status', [
  z.object({ status: z.literal('first_access') }),
  z.object({ status: z.literal('archived') }),
  z.object({ status: z.literal('unresolved') }),
  z.object({ status: z.literal('ready'), workspace: workspaceResponse, role: z.enum(workspaceRoles) }),
])

export type CreateWorkspaceBody = z.infer<typeof createWorkspaceBody>
export type RenameWorkspaceBody = z.infer<typeof renameWorkspaceBody>
export type MemberRoleBody = z.infer<typeof memberRoleBody>
export type WorkspaceResponse = z.infer<typeof workspaceResponse>
export type MemberResponse = z.infer<typeof memberResponse>
export type WorkspaceAccess = z.infer<typeof workspaceAccess>
