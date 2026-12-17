import type { AuthClientResponse, AuthResult } from './auth-client'
import { authErrorMessage } from './auth-messages'
import { reachClient } from './reach-client'

/** An invitation as its recipient sees it before answering: who invites, to which organization, with which role. */
export type InvitationDetails = {
  id: string
  email: string
  role: string
  organizationName: string
  inviterEmail: string
  expiresAt: string
}

type StoredInvitation = Omit<InvitationDetails, 'id' | 'expiresAt'> & { id: string | number; expiresAt: string | Date }

/**
 * The part of a Better Auth client with the organization plugin (`organizationClient`) that the invitation actions
 * use: read one invitation, accept it, reject it. Better Auth answers each only to a signed-in recipient whose email
 * is the invited one and is verified.
 */
export type InvitationClient = {
  organization: {
    getInvitation: (input: {
      query: { id: string }
    }) => Promise<AuthClientResponse & { data?: StoredInvitation | null }>
    acceptInvitation: (input: { invitationId: string }) => Promise<AuthClientResponse>
    rejectInvitation: (input: { invitationId: string }) => Promise<AuthClientResponse>
  }
}

/** The outcome of `getInvitation`: the invitation, or why it cannot be shown, in pt-BR. */
export type InvitationResult = { ok: true; invitation: InvitationDetails } | Extract<AuthResult, { ok: false }>

/** What Better Auth answers, with no code, to an invitation that is unknown, expired or already answered. */
const GONE_MESSAGE = 'Este convite não vale mais: ele expirou, foi cancelado ou já foi respondido.'

const refusal = (error: { code?: string | null; message?: string | null; status?: number | null }, fallback: string) =>
  error.code
    ? { ok: false as const, code: error.code, message: authErrorMessage(error, fallback) }
    : { ok: false as const, message: error.status === 400 ? GONE_MESSAGE : authErrorMessage(error, fallback) }

/**
 * Reads invitation `id` for the signed-in recipient. A refusal (signed in with another email, an email not verified,
 * an invitation that expired or was answered) resolves to `{ ok: false }` with its pt-BR message; it never throws.
 */
export async function getInvitation(client: InvitationClient, id: string): Promise<InvitationResult> {
  const { data, error } = await reachClient(() => client.organization.getInvitation({ query: { id } }))
  if (error) return refusal(error, 'Não foi possível abrir o convite.')
  if (!data) return { ok: false, message: GONE_MESSAGE }
  return {
    ok: true,
    invitation: {
      id: String(data.id),
      email: data.email,
      role: data.role,
      organizationName: data.organizationName,
      inviterEmail: data.inviterEmail,
      expiresAt: new Date(data.expiresAt).toISOString(),
    },
  }
}

/**
 * Accepts invitation `id`: the recipient becomes a member of the organization with the invited role, and the
 * organization the active one of the session. Never throws.
 */
export async function acceptInvitation(client: InvitationClient, id: string): Promise<AuthResult> {
  const { error } = await reachClient(() => client.organization.acceptInvitation({ invitationId: id }))
  return error ? refusal(error, 'Não foi possível aceitar o convite.') : { ok: true }
}

/** Rejects invitation `id`: it is no longer pending, and the recipient joins nothing. Never throws. */
export async function rejectInvitation(client: InvitationClient, id: string): Promise<AuthResult> {
  const { error } = await reachClient(() => client.organization.rejectInvitation({ invitationId: id }))
  return error ? refusal(error, 'Não foi possível recusar o convite.') : { ok: true }
}
