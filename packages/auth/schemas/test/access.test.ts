import { describe, expect, test } from 'bun:test'
import {
  CREATOR_ROLE,
  DEFAULT_ROLE,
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
