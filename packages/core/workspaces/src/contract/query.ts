import { idParam } from '@tc96/shared/contract/query'
import { z } from 'zod'

// The table-free surface of the workspaces package: what the admin's browser bundle imports. Rules,
// vocabulary and pure helpers live here once (ADR-0006); `workspace.ts` builds the table-bound door
// schemas from the same objects, and the server calls the same helpers. This file imports only zod.

// The role vocabulary. `members.role` is a pgEnum with the same values (test/vocabulary.test.ts pins it).
export const workspaceRoles = ['owner', 'admin', 'member'] as const
export type MemberRole = (typeof workspaceRoles)[number]

// Paths and names the apps already answer, so a workspace cannot shadow one.
export const RESERVED_SLUGS = [
  'admin',
  'api',
  'app',
  'assets',
  'auth',
  'health',
  'login',
  'logout',
  'me',
  'members',
  'new',
  'no-access',
  'onboarding',
  'openapi',
  'public',
  'settings',
  'signup',
  'static',
  'web',
  'workspace',
  'workspaces',
  'www',
] as const

const SLUG_MAX = 48
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

// 2 to 48 characters, lowercase letters and digits in hyphen-separated groups, not reserved.
export const slugSchema = z
  .string()
  .min(2)
  .max(SLUG_MAX)
  .regex(slugPattern, { message: 'Use lowercase letters and digits, separated by single hyphens' })
  .refine((slug) => !(RESERVED_SLUGS as readonly string[]).includes(slug), { message: 'This address is reserved' })

export const workspaceFieldRules = {
  name: z.string().trim().min(2).max(120),
  slug: slugSchema,
}

export const memberFieldRules = {
  role: z.enum(workspaceRoles),
}

export const createWorkspaceInput = z.object(workspaceFieldRules).strict()

// The slug is fixed at creation (AC-15): the rename input has no key for it.
export const renameWorkspaceInput = z.object({ name: workspaceFieldRules.name }).strict()

export const memberRoleInput = z.object(memberFieldRules).strict()

export const memberParams = z.object({ id: idParam })

export type CreateWorkspaceInput = z.infer<typeof createWorkspaceInput>
export type RenameWorkspaceInput = z.infer<typeof renameWorkspaceInput>
export type MemberRoleInput = z.infer<typeof memberRoleInput>
export type MemberParams = z.infer<typeof memberParams>

// A slug proposed from a workspace name: accents dropped, anything else folded into single hyphens.
// `null` when nothing valid comes out (too short, or reserved), so the form leaves the field empty.
export function suggestSlug(name: string): string | null {
  const folded = name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX)
    .replace(/-+$/, '')
  return slugSchema.safeParse(folded).success ? folded : null
}

// Owners and admins manage the workspace; a member manages nothing (AC-55, AC-56).
export function canManageWorkspace(role: MemberRole): boolean {
  return role === 'owner' || role === 'admin'
}

// Only an owner grants, changes or archives an owner: an admin may not touch an owner, nor make one.
// `nextRole` is the role being granted, when the action changes it.
export function canManageMember(actor: MemberRole, target: MemberRole, nextRole?: MemberRole): boolean {
  if (actor === 'owner') return true
  if (actor === 'admin') return target !== 'owner' && nextRole !== 'owner'
  return false
}
