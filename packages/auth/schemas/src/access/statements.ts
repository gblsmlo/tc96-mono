/**
 * Every resource of the access control and the actions it has: Better Auth's default statements of the organization
 * plugin (`organization`, `member`, `invitation`, `team`, `ac`), copied as data because a contract imports `zod`
 * only, plus `user`, the users the api serves. `@tc96/auth-config` builds `createAccessControl(STATEMENTS)` from it,
 * and its tests fail when a Better Auth upgrade changes the defaults.
 */
export const STATEMENTS = {
  organization: ['update', 'delete'],
  member: ['create', 'update', 'delete'],
  invitation: ['create', 'cancel'],
  team: ['create', 'update', 'delete'],
  ac: ['create', 'read', 'update', 'delete'],
  user: ['list', 'read', 'create', 'update', 'delete'],
} as const

export type Statements = typeof STATEMENTS
export type Resource = keyof Statements
export type Action<R extends Resource = Resource> = Statements[R][number]

/** One action on one resource, as a route asks for it: `{ resource: 'user', action: 'list' }`. */
export type Permission = { [R in Resource]: { resource: R; action: Action<R> } }[Resource]
