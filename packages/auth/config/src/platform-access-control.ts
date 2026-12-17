import { PLATFORM_ROLE_GRANTS, PLATFORM_ROLES, PLATFORM_STATEMENTS, type PlatformRole } from '@tc96/auth-schemas/access'
import { createAccessControl } from 'better-auth/plugins/access'

/**
 * The access control of Better Auth's `admin` plugin, built from the platform statements of
 * `@tc96/auth-schemas/access`: what can be done above every organization. It is separate from `accessControl`, the
 * organization plugin's, and reads the user's own platform role (`users.role`), never a role in an organization.
 */
export const platformAccessControl = createAccessControl(PLATFORM_STATEMENTS)

const newPlatformRole = (role: PlatformRole) => platformAccessControl.newRole(PLATFORM_ROLE_GRANTS[role])

/**
 * One Better Auth role per platform role of the contract (`PLATFORM_ROLES`), each granted exactly what
 * `PLATFORM_ROLE_GRANTS` lists. `createAuth` passes them to the `admin` plugin as `roles`, so every `/admin/*` route
 * answers from that matrix: no role impersonates or changes a platform role.
 */
export const platformAccessRoles = Object.fromEntries(
  PLATFORM_ROLES.map((role) => [role, newPlatformRole(role)]),
) as Record<PlatformRole, ReturnType<typeof newPlatformRole>>
