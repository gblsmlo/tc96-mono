import { describe, expect, test } from 'bun:test'
import { holdsRole, pageOf, removalRefusal, updateRefusal } from '../src'

// The rules alone: plain data in, a decision out. The roles as the api passes them; this package knows no role
// vocabulary of its own.
const OWNER = 'owner'
const rule = (targetId: number, actorId: number) => ({ targetId, actorId, ownerRole: OWNER })

describe('holdsRole', () => {
  test('reads a comma-separated role, trimmed, and never a prefix', () => {
    expect(holdsRole('owner', OWNER)).toBe(true)
    expect(holdsRole('admin, owner', OWNER)).toBe(true)
    expect(holdsRole('admin', OWNER)).toBe(false)
    expect(holdsRole('owners', OWNER)).toBe(false)
  })
})

describe('updateRefusal', () => {
  test("'actor-not-member' comes first, even on an owner target", () => {
    expect(updateRefusal([{ userId: 2, role: OWNER }], rule(2, 9))).toBe('actor-not-member')
  })

  test("'owner-only' when a non-owner changes an owner; an owner may, and anyone may change a non-owner", () => {
    const rows = [
      { userId: 1, role: OWNER },
      { userId: 2, role: 'admin' },
      { userId: 3, role: 'member' },
    ]
    expect(updateRefusal(rows, rule(1, 2))).toBe('owner-only')
    expect(updateRefusal(rows, rule(1, 1))).toBeUndefined()
    expect(updateRefusal(rows, rule(3, 2))).toBeUndefined()
  })

  test('a target that is not a member is no refusal of the rule: the store answers undefined', () => {
    expect(updateRefusal([{ userId: 2, role: 'admin' }], rule(99, 2))).toBeUndefined()
  })
})

describe('removalRefusal', () => {
  const rows = [
    { userId: 1, role: OWNER },
    { userId: 2, role: 'admin' },
    { userId: 3, role: 'member' },
  ]

  test("in order: 'not-member', then 'actor-not-member', then 'owner-only', then 'last-owner'", () => {
    expect(removalRefusal(rows, rule(99, 9))).toBe('not-member')
    expect(removalRefusal(rows, rule(3, 9))).toBe('actor-not-member')
    expect(removalRefusal(rows, rule(1, 2))).toBe('owner-only')
    expect(removalRefusal(rows, rule(1, 1))).toBe('last-owner')
    expect(removalRefusal(rows, rule(3, 2))).toBeUndefined()
  })

  test('an owner may remove an owner when another one stays, a comma-separated role included', () => {
    const twoOwners = [...rows, { userId: 4, role: `${OWNER},admin` }]
    expect(removalRefusal(twoOwners, rule(1, 4))).toBeUndefined()
    expect(removalRefusal(twoOwners, rule(4, 1))).toBeUndefined()
  })
})

describe('pageOf', () => {
  test('says whether more follow', () => {
    expect(pageOf([1, 2], 3, 0)).toEqual({ items: [1, 2], total: 3, hasMore: true })
    expect(pageOf([3], 3, 2)).toEqual({ items: [3], total: 3, hasMore: false })
  })
})
