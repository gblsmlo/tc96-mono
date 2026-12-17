import { createServerFn } from '@tanstack/react-start'
import { roleSchema } from '@tc96/auth-schemas/access'
import { z } from 'zod'
import {
  cancelInvitation,
  createOrganization,
  inviteMember,
  listInvitations,
  readOrganizations,
  setActiveOrganization,
} from './organization.server'

/** The name of a new organization: what the onboarding screen asks for. */
export const organizationNameSchema = z.string().trim().min(2).max(80)

const organizationId = z.string().regex(/^\d+$/)

/** The organizations of the signed-in person and the active one, for the private routes' guard. */
export const getOrganizationsFn = createServerFn({ method: 'GET' }).handler(async () => readOrganizations())

export const createOrganizationFn = createServerFn({ method: 'POST' })
  .validator(z.object({ name: organizationNameSchema }))
  .handler(async ({ data }) => createOrganization(data.name))

export const setActiveOrganizationFn = createServerFn({ method: 'POST' })
  .validator(z.object({ organizationId }))
  .handler(async ({ data }) => setActiveOrganization(data.organizationId))

export const listInvitationsFn = createServerFn({ method: 'GET' }).handler(async () => listInvitations())

/** An invitation as the screen sends it: an email (trimmed, in lowercase, as the api keeps it) and a role. */
export const invitationInput = z.object({
  email: z.email().trim().toLowerCase(),
  role: roleSchema,
})

export const inviteMemberFn = createServerFn({ method: 'POST' })
  .validator(invitationInput)
  .handler(async ({ data }) => inviteMember(data))

export const cancelInvitationFn = createServerFn({ method: 'POST' })
  .validator(z.object({ invitationId: z.string().regex(/^\d+$/) }))
  .handler(async ({ data }) => cancelInvitation(data.invitationId))
