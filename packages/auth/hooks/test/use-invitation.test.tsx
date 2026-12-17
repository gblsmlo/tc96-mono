import { describe, expect, mock, test } from 'bun:test'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { AuthClientResponse, InvitationClient } from '@tc96/auth-actions'
import { useInvitation } from '../src/use-invitation'
import type { SignedInSession } from '../src/use-redirect-signed-in'

// The invitation page's state: a client double with the organization plugin's three calls and a session.

const USER = { user: { id: '1', email: 'convidada@example.com' }, session: { id: 's' } }
const stored = {
  id: 4,
  email: 'convidada@example.com',
  role: 'admin',
  organizationName: 'Acme',
  inviterEmail: 'dona@example.com',
  expiresAt: '2026-12-18T12:00:00.000Z',
}

const invitationClient = (
  session: SignedInSession,
  read: AuthClientResponse & { data?: typeof stored | null } = { data: stored, error: null },
  answer: AuthClientResponse = { error: null },
) => {
  const client = {
    useSession: mock(() => session),
    organization: {
      getInvitation: mock(async (_input: { query: { id: string } }) => read),
      acceptInvitation: mock(async (_input: { invitationId: string }) => answer),
      rejectInvitation: mock(async (_input: { invitationId: string }) => answer),
    },
  } satisfies InvitationClient & { useSession: () => SignedInSession }
  return client
}

describe('useInvitation', () => {
  test('without a session it is signed-out and reads nothing', () => {
    const client = invitationClient({ data: null, isPending: false })
    const { result } = renderHook(() => useInvitation(client, '4'))
    expect(result.current.state).toEqual({ status: 'signed-out' })
    expect(client.organization.getInvitation).not.toHaveBeenCalled()
  })

  test('while the session is unknown it is loading', () => {
    const { result } = renderHook(() => useInvitation(invitationClient({ data: null, isPending: true }), '4'))
    expect(result.current.state).toEqual({ status: 'loading' })
  })

  test('with a session it reads the invitation by id and is ready to answer', async () => {
    const client = invitationClient({ data: USER, isPending: false })
    const { result } = renderHook(() => useInvitation(client, '4'))
    await waitFor(() => expect(result.current.state.status).toBe('ready'))
    expect(result.current.state).toEqual({
      status: 'ready',
      invitation: { ...stored, id: '4' },
      answering: false,
    })
    expect(client.organization.getInvitation).toHaveBeenCalledWith({ query: { id: '4' } })
  })

  test('a refusal of Better Auth is unavailable, with its pt-BR message', async () => {
    const client = invitationClient(
      { data: USER, isPending: false },
      { error: { code: 'EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION', status: 403 } },
    )
    const { result } = renderHook(() => useInvitation(client, '4'))
    await waitFor(() => expect(result.current.state.status).toBe('unavailable'))
    expect(result.current.state).toEqual({
      status: 'unavailable',
      code: 'EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION',
      message: 'Confirme seu e-mail para ver o convite. Abra o link que enviamos para você.',
    })
  })

  test('accept answers true and the state becomes accepted', async () => {
    const client = invitationClient({ data: USER, isPending: false })
    const { result } = renderHook(() => useInvitation(client, '4'))
    await waitFor(() => expect(result.current.state.status).toBe('ready'))
    let taken: boolean | undefined
    await act(async () => {
      taken = await result.current.accept()
    })
    expect(taken).toBe(true)
    expect(client.organization.acceptInvitation).toHaveBeenCalledWith({ invitationId: '4' })
    expect(result.current.state.status).toBe('accepted')
  })

  test('a refused answer stays ready, with the message, and answers false', async () => {
    const client = invitationClient(
      { data: USER, isPending: false },
      { data: stored, error: null },
      { error: { code: 'INVITATION_NOT_FOUND', status: 400 } },
    )
    const { result } = renderHook(() => useInvitation(client, '4'))
    await waitFor(() => expect(result.current.state.status).toBe('ready'))
    let taken: boolean | undefined
    await act(async () => {
      taken = await result.current.reject()
    })
    expect(taken).toBe(false)
    expect(result.current.state).toMatchObject({
      status: 'ready',
      answering: false,
      error: 'Este convite não vale mais: ele expirou, foi cancelado ou já foi respondido.',
    })
  })
})
