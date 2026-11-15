import { ROLE_GRANTS, ROLES, STATEMENTS, type Role } from '@tc96/auth-schemas/access'
import { createAccessControl } from 'better-auth/plugins/access'

/**
 * Better Auth's access control, built from the statements of `@tc96/auth-schemas/access`: every resource and action
 * a role can be granted. `createAuth` passes it to the organization plugin as `ac`.
 */
export const accessControl = createAccessControl(STATEMENTS)

const newRole = (role: Role) => accessControl.newRole(ROLE_GRANTS[role])

/**
 * One Better Auth role per role of the contract (`ROLES`), each granted exactly what `ROLE_GRANTS` lists.
 * `createAuth` passes them to the organization plugin as `roles`, so `auth.api.hasPermission` and the plugin's own
 * endpoints (creating an invitation, removing a member) answer from the same matrix.
 */
export const accessRoles = Object.fromEntries(ROLES.map((role) => [role, newRole(role)])) as Record<
  Role,
  ReturnType<typeof newRole>
>
