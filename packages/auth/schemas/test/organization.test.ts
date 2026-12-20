import { describe, expect, test } from 'bun:test'
import { organizationSlug, pendingInvitations } from '../src/organization'

describe('organizationSlug', () => {
  test('lowers the name, drops its accents and joins the rest with hyphens, then the suffix', () => {
    expect(organizationSlug('  Ação & Cia. Ltda ', 'ab12')).toBe('acao-cia-ltda-ab12')
  })

  test('cuts a long name, and falls back to the suffix for a name with no letter or digit', () => {
    expect(organizationSlug('a'.repeat(90), 'x1')).toBe(`${'a'.repeat(40)}-x1`)
    expect(organizationSlug('!!!', 'x1')).toBe('x1')
  })
})

describe('pendingInvitations', () => {
  const now = new Date('2026-12-16T12:00:00Z')
  const invitation = (id: string, status: string, expiresAt: string) => ({
    id,
    email: `${id}@example.com`,
    role: 'member',
    status,
    expiresAt,
  })

  test('keeps the pending ones that have not expired, soonest expiry first', () => {
    const list = [
      invitation('late', 'pending', '2026-12-18T12:00:00Z'),
      invitation('accepted', 'accepted', '2026-12-18T12:00:00Z'),
      invitation('canceled', 'canceled', '2026-12-18T12:00:00Z'),
      invitation('expired', 'pending', '2026-12-16T11:59:59Z'),
      invitation('soon', 'pending', '2026-12-17T12:00:00Z'),
    ]
    expect(pendingInvitations(list, now).map(({ id }) => id)).toEqual(['soon', 'late'])
  })
})
