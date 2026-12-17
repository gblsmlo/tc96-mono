import { afterEach, beforeEach, describe, expect, type Mock, mock, spyOn, test } from 'bun:test'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { env } from '../src/env'
import { readInvitationId, withInvitation } from '../src/features/auth/lib/invitation-links'

// The invitation journey of the web: the accept page and the sign-in and sign-up pages that come back to it, with a
// Better Auth client double (the organization plugin's three calls and the session).

type Session = { data: unknown; isPending: boolean }
type Answer = { data?: unknown; error?: { code?: string; message?: string; status?: number } | null }

const SIGNED_OUT: Session = { data: null, isPending: false }
const SIGNED_IN: Session = { data: { user: { id: '1' } }, isPending: false }
const invitation = {
  id: 4,
  email: 'convidada@example.com',
  role: 'admin',
  organizationName: 'Acme',
  inviterEmail: 'dona@example.com',
  expiresAt: '2026-12-18T12:00:00.000Z',
}

let session = SIGNED_OUT
let read: Answer = { data: invitation, error: null }
const authClient = {
  useSession: mock(() => session),
  signIn: { email: mock(async (_input: unknown): Promise<Answer> => ({ data: null, error: null })) },
  signUp: { email: mock(async (_input: unknown): Promise<Answer> => ({ data: { token: null }, error: null })) },
  signOut: mock(async (): Promise<Answer> => ({ error: null })),
  organization: {
    getInvitation: mock(async (_input: unknown): Promise<Answer> => read),
    acceptInvitation: mock(async (_input: unknown): Promise<Answer> => ({ data: {}, error: null })),
    rejectInvitation: mock(async (_input: unknown): Promise<Answer> => ({ data: {}, error: null })),
  },
}

mock.module('../src/features/auth/lib/auth-client', () => ({ authClient }))
const { AcceptInvitationPage, SignInPage, SignUpPage } = await import('../src/features/auth')

const WEB = 'http://web.test:3000'
const HOME = `${env.PUBLIC_ADMIN_URL}/`
let assign: Mock<(url: string | URL) => void>

const at = (path: string) =>
  (window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL(`${WEB}${path}`)
const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0))
const settle = () => act(async () => nextTask())

beforeEach(() => {
  session = SIGNED_OUT
  read = { data: invitation, error: null }
  for (const call of [
    authClient.signUp.email,
    authClient.organization.getInvitation,
    authClient.organization.acceptInvitation,
    authClient.organization.rejectInvitation,
  ])
    call.mockClear()
  assign = spyOn(window.location, 'assign').mockImplementation(() => {})
})

afterEach(() => {
  assign.mockRestore()
})

describe('invitation links', () => {
  test('reads only a numeric id, so the parameter never carries a path or another host', () => {
    expect(readInvitationId('?id=42', 'id')).toBe('42')
    for (const search of ['', '?id=', '?id=abc', '?id=//evil.example', '?id=4%2F..', '?other=4'])
      expect(readInvitationId(search, 'id')).toBeNull()
  })

  test('keeps the invitation on the way to sign in or sign up, and drops nothing without one', () => {
    expect(withInvitation('/sign-up', '42')).toBe('/sign-up?invitation=42')
    expect(withInvitation('/sign-up', null)).toBe('/sign-up')
  })
})

describe('the accept page', () => {
  test('the HTML of the build holds a status and no button: the id is read after hydration', () => {
    const html = renderToString(<AcceptInvitationPage />)
    expect(html).toContain('role="status"')
    expect(html).not.toContain('Aceitar convite')
  })

  test('a link without a valid id says so and reads nothing', async () => {
    at('/accept-invitation?id=x')
    render(<AcceptInvitationPage />)
    await settle()
    expect(screen.getByRole('alert').textContent).toContain('link de convite está incompleto')
    expect(authClient.organization.getInvitation).not.toHaveBeenCalled()
  })

  test('without a session, offers to sign in or to sign up, each coming back to the invitation', async () => {
    at('/accept-invitation?id=4')
    render(<AcceptInvitationPage />)
    await settle()
    expect(screen.getByRole('link', { name: 'Entrar' }).getAttribute('href')).toBe('/sign-in?invitation=4')
    expect(screen.getByRole('link', { name: 'Criar conta' }).getAttribute('href')).toBe('/sign-up?invitation=4')
    expect(authClient.organization.getInvitation).not.toHaveBeenCalled()
  })

  test('signed in, shows the organization, who invites and the role; accepting opens the admin', async () => {
    session = SIGNED_IN
    at('/accept-invitation?id=4')
    render(<AcceptInvitationPage />)
    await settle()
    expect(screen.getByRole('heading').textContent).toBe('Convite para Acme')
    expect(screen.getByText('dona@example.com convidou você para entrar como administrador.')).toBeTruthy()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Aceitar convite' }))
      await nextTask()
    })
    expect(authClient.organization.acceptInvitation).toHaveBeenCalledWith({ invitationId: '4' })
    expect(assign).toHaveBeenCalledWith(HOME)
  })

  test('rejecting stays on the page, says so, and opens nothing', async () => {
    session = SIGNED_IN
    at('/accept-invitation?id=4')
    render(<AcceptInvitationPage />)
    await settle()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Recusar' }))
      await nextTask()
    })
    expect(authClient.organization.rejectInvitation).toHaveBeenCalledWith({ invitationId: '4' })
    expect(screen.getByRole('status').textContent).toContain('Convite recusado')
    expect(assign).not.toHaveBeenCalled()
  })

  test('an email not verified, or another email, shows the reason and offers to sign out, with no answer button', async () => {
    session = SIGNED_IN
    read = { error: { code: 'YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION', status: 403 } }
    at('/accept-invitation?id=4')
    render(<AcceptInvitationPage />)
    await settle()
    expect(screen.getByRole('alert').textContent).toContain('enviado para outro e-mail')
    expect(screen.getByRole('button', { name: 'Sair' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Aceitar convite' })).toBeNull()
  })
})

describe('sign-up and sign-in through an invitation', () => {
  test('a sign-up with ?invitation= sends the verification link back to the accept page', async () => {
    at('/sign-up?invitation=4')
    render(<SignUpPage />)
    await settle()
    fireEvent.change(screen.getByLabelText(/^Nome/), { target: { value: 'Convidada' } })
    fireEvent.change(screen.getByLabelText(/^E-mail/), { target: { value: 'convidada@example.com' } })
    fireEvent.change(screen.getByLabelText(/^Senha/), { target: { value: 'uma-senha-longa' } })
    fireEvent.change(screen.getByLabelText(/^Confirm/), { target: { value: 'uma-senha-longa' } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Criar conta$/ }))
      await nextTask()
    })
    expect(authClient.signUp.email).toHaveBeenCalledWith(
      expect.objectContaining({ callbackURL: `${WEB}/accept-invitation?id=4` }),
    )
  })

  test('a sign-up without one sends the link to the admin home, as before', async () => {
    at('/sign-up')
    render(<SignUpPage />)
    await settle()
    fireEvent.change(screen.getByLabelText(/^Nome/), { target: { value: 'Ana' } })
    fireEvent.change(screen.getByLabelText(/^E-mail/), { target: { value: 'ana@example.com' } })
    fireEvent.change(screen.getByLabelText(/^Senha/), { target: { value: 'uma-senha-longa' } })
    fireEvent.change(screen.getByLabelText(/^Confirm/), { target: { value: 'uma-senha-longa' } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Criar conta$/ }))
      await nextTask()
    })
    expect(authClient.signUp.email).toHaveBeenCalledWith(expect.objectContaining({ callbackURL: HOME }))
  })

  test('a signed-in visitor on /sign-in?invitation= goes to the accept page, not to the admin', async () => {
    session = SIGNED_IN
    at('/sign-in?invitation=4')
    render(<SignInPage />)
    await settle()
    await act(nextTask)
    expect(assign).toHaveBeenLastCalledWith(`${WEB}/accept-invitation?id=4`)
    expect(assign).not.toHaveBeenCalledWith(HOME)
  })
})
