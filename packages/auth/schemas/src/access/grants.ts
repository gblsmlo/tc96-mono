import type { Role } from './roles'
import type { Action, Resource } from './statements'

/** What one role may do: for each resource it touches, the actions it is granted. */
export type RoleGrants = { readonly [R in Resource]?: readonly Action<R>[] }

/**
 * The permission matrix: Better Auth's default `owner`, `admin` and `member` roles, plus every `user` action for
 * `owner` and `admin`. A `member` manages nothing but reads the access control (`ac: ['read']`), as Better Auth's
 * default member does, and works on the organization's tasks.
 *
 * `task` is granted to every role (TASKS-01): tasks are the work of the whole organization, not a management act.
 *
 * `user` is identity across tenants (one row per person, not per organization): the grant is checked against the
 * role in the session's active organization, yet acts on every user (AUTHZ-01, gap L3).
 */
export const ROLE_GRANTS = {
  owner: {
    organization: ['update', 'delete'],
    member: ['create', 'update', 'delete'],
    invitation: ['create', 'cancel'],
    team: ['create', 'update', 'delete'],
    ac: ['create', 'read', 'update', 'delete'],
    user: ['list', 'read', 'create', 'update', 'delete'],
    task: ['list', 'read', 'create', 'update'],
  },
  admin: {
    organization: ['update'],
    member: ['create', 'update', 'delete'],
    invitation: ['create', 'cancel'],
    team: ['create', 'update', 'delete'],
    ac: ['create', 'read', 'update', 'delete'],
    user: ['list', 'read', 'create', 'update', 'delete'],
    task: ['list', 'read', 'create', 'update'],
  },
  member: {
    organization: [],
    member: [],
    invitation: [],
    team: [],
    ac: ['read'],
    task: ['list', 'read', 'create', 'update'],
  },
} as const satisfies Record<Role, RoleGrants>

/** Whether `role` may do `action` on `resource`, read from `ROLE_GRANTS`: for a client that hides what it may not do. */
export const roleCan = <R extends Resource>(role: Role, resource: R, action: Action<R>): boolean => {
  const grants: RoleGrants = ROLE_GRANTS[role]
  const actions: readonly string[] = grants[resource] ?? []
  return actions.includes(action)
}
