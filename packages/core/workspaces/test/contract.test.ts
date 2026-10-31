import { describe, expect, test } from 'bun:test'
import {
  canManageMember,
  canManageWorkspace,
  createWorkspaceInput,
  type MemberRole,
  RESERVED_SLUGS,
  renameWorkspaceInput,
  suggestSlug,
  workspaceRoles,
} from '../src/contract/query'
import { createWorkspaceBody, renameWorkspaceBody } from '../src/contract'

const withSlug = (slug: string) => createWorkspaceInput.safeParse({ name: 'Studio', slug })

describe('slug (AC-08)', () => {
  test('C05: 2 to 48 characters', () => {
    expect(withSlug('a').success).toBe(false)
    expect(withSlug('ab').success).toBe(true)
    expect(withSlug('a'.repeat(48)).success).toBe(true)
    expect(withSlug('a'.repeat(49)).success).toBe(false)
  })

  test.each(['Ab', '-ab', 'ab-', 'a--b', 'a_b'])('C05: refuses %p', (slug) => {
    expect(withSlug(slug).success).toBe(false)
  })

  test('C05: accepts hyphen-separated groups of letters and digits', () => {
    for (const slug of ['a1', 'studio-2', 'my-studio-9']) expect(withSlug(slug).success).toBe(true)
  })

  test.each([...RESERVED_SLUGS])('C06: refuses the reserved slug %p on the path slug', (slug) => {
    for (const result of [withSlug(slug), createWorkspaceBody.safeParse({ name: 'Studio', slug })]) {
      expect(result.success).toBe(false)
      expect(result.error?.issues.map((issue) => issue.path)).toContainEqual(['slug'])
    }
  })
})

describe('name (AC-08)', () => {
  test('C07: trims, then needs two characters', () => {
    expect(createWorkspaceInput.safeParse({ name: ' a ', slug: 'ab' }).success).toBe(false)
    expect(createWorkspaceInput.parse({ name: ' ab ', slug: 'ab' }).name).toBe('ab')
    expect(createWorkspaceBody.parse({ name: ' ab ', slug: 'ab' }).name).toBe('ab')
  })
})

describe('rename (AC-15)', () => {
  test('C08: the rename input and body refuse a slug', () => {
    for (const schema of [renameWorkspaceInput, renameWorkspaceBody]) {
      expect(schema.safeParse({ name: 'Studio' }).success).toBe(true)
      expect(schema.safeParse({ name: 'Studio', slug: 'other' }).success).toBe(false)
    }
  })
})

describe('roles (AC-55, AC-56)', () => {
  const [owner, admin, member] = workspaceRoles

  test('C168: canManageMember', () => {
    for (const target of workspaceRoles) {
      expect(canManageMember(owner, target)).toBe(true)
      for (const next of workspaceRoles) expect(canManageMember(owner, target, next)).toBe(true)
    }
    for (const target of [admin, member]) {
      expect(canManageMember(admin, target)).toBe(true)
      for (const next of [admin, member]) expect(canManageMember(admin, target, next)).toBe(true)
    }
    expect(canManageMember(admin, owner)).toBe(false)
    expect(canManageMember(admin, owner, member)).toBe(false)
    expect(canManageMember(admin, member, owner)).toBe(false)
    expect(canManageMember(admin, admin, owner)).toBe(false)
    for (const target of workspaceRoles) {
      expect(canManageMember(member, target)).toBe(false)
      for (const next of workspaceRoles) expect(canManageMember(member, target, next)).toBe(false)
    }
  })

  test('C168: canManageWorkspace', () => {
    const verdicts = Object.fromEntries(workspaceRoles.map((role: MemberRole) => [role, canManageWorkspace(role)]))
    expect(verdicts).toEqual({ owner: true, admin: true, member: false })
  })
})

describe('suggestSlug (AC-07)', () => {
  test('C25: the three named cases', () => {
    expect(suggestSlug('Ação Rápida & Cia')).toBe('acao-rapida-cia')
    const long = suggestSlug('Estúdio de Advocacia Silva Santos e Associados Consultoria Ltda')
    expect(long?.length).toBeLessThanOrEqual(48)
    expect(long?.endsWith('-')).toBe(false)
    expect(suggestSlug('!!!')).toBeNull()
  })
})

describe('suggestSlug', () => {
  test('folds accents, case and punctuation into one valid slug', () => {
    expect(suggestSlug('Estúdio da Ana & Cia.')).toBe('estudio-da-ana-cia')
  })

  test('answers null when nothing valid comes out', () => {
    expect(suggestSlug('')).toBeNull()
    expect(suggestSlug('!')).toBeNull()
    expect(suggestSlug('A')).toBeNull()
    expect(suggestSlug('Admin')).toBeNull()
  })

  test('cuts at 48 characters without a trailing hyphen', () => {
    const slug = suggestSlug(`${'a'.repeat(47)} b`)
    expect(slug).toBe('a'.repeat(47))
    expect(withSlug(slug ?? '').success).toBe(true)
  })
})
