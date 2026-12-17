/**
 * Every resource of the access control and the actions it has: Better Auth's default statements of the organization
 * plugin (`organization`, `member`, `invitation`, `team`, `ac`), copied as data because a contract imports `zod`
 * only, plus `user` and `task`, the resources the api serves. `@tc96/auth-config` builds
 * `createAccessControl(STATEMENTS)` from it, and its tests fail when a Better Auth upgrade changes the defaults: this
 * copy follows every upgrade by hand.
 *
 * `team` is a workspace: a group of members inside the organization. Its actions create, rename and delete one;
 * putting a member in a workspace or taking one out asks `member:update` and `member:delete`, as Better Auth does.
 *
 * The `user` actions act on the members of the session's active organization only (AUTHZ-01): `list` and `read` see
 * its members, `create` makes a user and adds it as a member, `update` changes a member's identity, and `delete`
 * removes the member from the organization (its `members` row), never the user, whose identity, accounts, sessions
 * and other memberships stay.
 *
 * The `task` actions act on the tasks of the session's active organization only (TASKS-01): `list` sees them, `read`
 * sees one, `create` adds one, and `update` changes its title or marks it done.
 */
export const STATEMENTS = {
  organization: ['update', 'delete'],
  member: ['create', 'update', 'delete'],
  invitation: ['create', 'cancel'],
  team: ['create', 'update', 'delete'],
  ac: ['create', 'read', 'update', 'delete'],
  user: ['list', 'read', 'create', 'update', 'delete'],
  task: ['list', 'read', 'create', 'update'],
} as const

export type Statements = typeof STATEMENTS
export type Resource = keyof Statements
export type Action<R extends Resource = Resource> = Statements[R][number]

/** One action on one resource, as a route asks for it: `{ resource: 'user', action: 'list' }`. */
export type Permission = { [R in Resource]: { resource: R; action: Action<R> } }[Resource]
