import { describe, expect, test } from 'bun:test'
import {
  CREATOR_ROLE,
  DEFAULT_PLATFORM_ROLE,
  DEFAULT_ROLE,
  PLATFORM_ROLE_GRANTS,
  PLATFORM_ROLES,
  PLATFORM_STATEMENTS,
  type PlatformResource,
  platformRoleCan,
  platformRoleSchema,
  ROLE_GRANTS,
  ROLES,
  roleCan,
  roleSchema,
  STATEMENTS,
  type Resource,
} from '../src/access'

const USER_ACTIONS = ['list', 'read', 'create', 'update', 'delete'] as const
const TASK_ACTIONS = ['list', 'read', 'create', 'update'] as const

describe('ROLES and roleSchema', () => {
  test('are owner, admin and member, and the schema refuses anything else', () => {
    expect(ROLES).toEqual(['owner', 'admin', 'member'])
    for (const role of ROLES) expect(roleSchema.parse(role)).toBe(role)
    for (const other of ['Owner', 'superadmin', '', ' admin']) expect(roleSchema.safeParse(other).success).toBe(false)
  })

  test('the creator of an organization is its owner', () => {
    expect(CREATOR_ROLE).toBe('owner')
    expect(ROLES).toContain(CREATOR_ROLE)
  })

  test('a user the api adds to an organization is a member, the role that manages nothing', () => {
    expect(DEFAULT_ROLE).toBe('member')
    expect(ROLES).toContain(DEFAULT_ROLE)
    expect(roleCan(DEFAULT_ROLE, 'user', 'list')).toBe(false)
  })
})

describe('STATEMENTS and ROLE_GRANTS', () => {
  test('the user resource has the five actions of the users routes', () => {
    expect(STATEMENTS.user).toEqual(USER_ACTIONS)
  })

  test('the task resource has the four actions of the tasks routes (TASKS-01)', () => {
    expect(STATEMENTS.task).toEqual(TASK_ACTIONS)
  })

  test('every grant is a resource of STATEMENTS and one of its actions', () => {
    for (const role of ROLES) {
      for (const [resource, actions] of Object.entries(ROLE_GRANTS[role])) {
        const known: readonly string[] = STATEMENTS[resource as Resource]
        expect({ role, resource, known: Boolean(known) }).toEqual({ role, resource, known: true })
        for (const action of actions)
          expect({ role, resource, action, ok: known.includes(action) }).toMatchObject({ ok: true })
      }
    }
  })
})

describe('roleCan', () => {
  test('owner and admin hold every user action; member holds none', () => {
    for (const action of USER_ACTIONS) {
      expect(roleCan('owner', 'user', action)).toBe(true)
      expect(roleCan('admin', 'user', action)).toBe(true)
      expect(roleCan('member', 'user', action)).toBe(false)
    }
  })

  test('every role holds every task action, member included (TASKS-01)', () => {
    for (const role of ROLES) for (const action of TASK_ACTIONS) expect(roleCan(role, 'task', action)).toBe(true)
  })

  test('only the owner deletes the organization; member only reads the access control', () => {
    expect(roleCan('owner', 'organization', 'delete')).toBe(true)
    expect(roleCan('admin', 'organization', 'delete')).toBe(false)
    expect(roleCan('admin', 'organization', 'update')).toBe(true)
    expect(roleCan('member', 'invitation', 'create')).toBe(false)
    expect(roleCan('admin', 'invitation', 'create')).toBe(true)
    expect(roleCan('member', 'ac', 'read')).toBe(true)
    expect(roleCan('member', 'ac', 'update')).toBe(false)
  })
})

describe('workspaces in ROLE_GRANTS', () => {
  test('owner and admin create, rename and delete a workspace; member does none of the three', () => {
    for (const action of STATEMENTS.team) {
      expect(roleCan('owner', 'team', action)).toBe(true)
      expect(roleCan('admin', 'team', action)).toBe(true)
      expect(roleCan('member', 'team', action)).toBe(false)
    }
  })

  test('putting a member in a workspace and taking one out are member:update and member:delete: owner and admin only', () => {
    for (const action of ['update', 'delete'] as const) {
      expect(roleCan('owner', 'member', action)).toBe(true)
      expect(roleCan('admin', 'member', action)).toBe(true)
      expect(roleCan('member', 'member', action)).toBe(false)
    }
  })
})

describe('PLATFORM_ROLES and platformRoleSchema', () => {
  test("are the admin plugin's admin and user, and the schema refuses anything else", () => {
    expect(PLATFORM_ROLES).toEqual(['admin', 'user'])
    for (const role of PLATFORM_ROLES) expect(platformRoleSchema.parse(role)).toBe(role)
    for (const other of ['owner', 'member', 'Admin', 'superadmin', ''])
      expect(platformRoleSchema.safeParse(other).success).toBe(false)
  })

  test('a new user is a plain user of the platform, the role that does nothing there', () => {
    expect(DEFAULT_PLATFORM_ROLE).toBe('user')
    for (const [resource, actions] of Object.entries(PLATFORM_STATEMENTS))
      for (const action of actions)
        expect(platformRoleCan(DEFAULT_PLATFORM_ROLE, resource as PlatformResource, action as never)).toBe(false)
  })
})

describe('PLATFORM_STATEMENTS and PLATFORM_ROLE_GRANTS', () => {
  test('every platform grant is a resource of PLATFORM_STATEMENTS and one of its actions', () => {
    for (const role of PLATFORM_ROLES) {
      for (const [resource, actions] of Object.entries(PLATFORM_ROLE_GRANTS[role])) {
        const known: readonly string[] = PLATFORM_STATEMENTS[resource as PlatformResource]
        for (const action of actions)
          expect({ role, resource, action, ok: known.includes(action) }).toMatchObject({ ok: true })
      }
    }
  })

  test('the platform admin lists, reads and bans users, and lists and revokes sessions: nothing else', () => {
    expect(PLATFORM_ROLE_GRANTS.admin).toEqual({ user: ['list', 'get', 'ban'], session: ['list', 'revoke'] })
  })

  test('no platform role impersonates or changes a platform role', () => {
    for (const role of PLATFORM_ROLES)
      for (const action of ['impersonate', 'impersonate-admins', 'set-role'] as const)
        expect({ role, action, granted: platformRoleCan(role, 'user', action) }).toEqual({
          role,
          action,
          granted: false,
        })
  })
})
