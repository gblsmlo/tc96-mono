import { describe, expect, mock, test } from 'bun:test'
import type { AuthClientResponse } from '../src/auth-client'
import { NETWORK_ERROR_MESSAGE } from '../src/auth-messages'
import { acceptInvitation, getInvitation, type InvitationClient, rejectInvitation } from '../src/invitation'

const stored = {
  id: 4,
  email: 'convidada@example.com',
  role: 'admin',
  organizationName: 'Acme',
  inviterEmail: 'dona@example.com',
  expiresAt: new Date('2026-12-18T12:00:00Z'),
}

const client = (
  read: AuthClientResponse & { data?: typeof stored | null },
  answer: AuthClientResponse = { error: null },
) =>
  ({
    organization: {
      getInvitation: mock(async () => read),
      acceptInvitation: mock(async () => answer),
      rejectInvitation: mock(async () => answer),
    },
  }) satisfies InvitationClient

describe('getInvitation', () => {
  test('answers the invitation with a string id and an ISO expiry', async () => {
    const fake = client({ data: stored, error: null })
    expect(await getInvitation(fake, '4')).toEqual({
      ok: true,
      invitation: { ...stored, id: '4', expiresAt: '2026-12-18T12:00:00.000Z' },
    })
    expect(fake.organization.getInvitation).toHaveBeenCalledWith({ query: { id: '4' } })
  })

  test('another email, or an email not verified, resolve to their pt-BR message and code', async () => {
    expect(
      await getInvitation(client({ error: { code: 'YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION', status: 403 } }), '4'),
    ).toEqual({
      ok: false,
      code: 'YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION',
      message: 'Este convite foi enviado para outro e-mail. Entre com o e-mail convidado.',
    })
    expect(
      await getInvitation(client({ error: { code: 'EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION', status: 403 } }), '4'),
    ).toMatchObject({ ok: false, code: 'EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION' })
  })

  test('an invitation no longer pending (a 400 with no code) says so in pt-BR, never in English', async () => {
    expect(await getInvitation(client({ error: { message: 'Invitation not found!', status: 400 } }), '4')).toEqual({
      ok: false,
      message: 'Este convite não vale mais: ele expirou, foi cancelado ou já foi respondido.',
    })
  })

  test('a call that never reached the api resolves to the network message', async () => {
    const offline = {
      organization: {
        getInvitation: async () => {
          throw new TypeError('fetch failed')
        },
        acceptInvitation: async () => ({ error: null }),
        rejectInvitation: async () => ({ error: null }),
      },
    } satisfies InvitationClient
    expect(await getInvitation(offline, '4')).toEqual({ ok: false, message: NETWORK_ERROR_MESSAGE })
  })
})

describe('acceptInvitation and rejectInvitation', () => {
  test('send the invitation id, and resolve ok', async () => {
    const fake = client({ data: stored, error: null })
    expect(await acceptInvitation(fake, '4')).toEqual({ ok: true })
    expect(await rejectInvitation(fake, '4')).toEqual({ ok: true })
    expect(fake.organization.acceptInvitation).toHaveBeenCalledWith({ invitationId: '4' })
    expect(fake.organization.rejectInvitation).toHaveBeenCalledWith({ invitationId: '4' })
  })

  test('an unverified email is refused with its pt-BR message', async () => {
    const code = 'EMAIL_VERIFICATION_REQUIRED_BEFORE_ACCEPTING_OR_REJECTING_INVITATION'
    expect(
      await acceptInvitation(client({ data: stored, error: null }, { error: { code, status: 403 } }), '4'),
    ).toEqual({
      ok: false,
      code,
      message: 'Confirme seu e-mail para responder ao convite. Abra o link que enviamos para você.',
    })
  })
})
