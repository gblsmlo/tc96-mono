import { afterEach, beforeEach, describe, expect, type Mock, mock, spyOn, test } from 'bun:test'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { env } from '../src/env'

type Session = { data: unknown; isPending: boolean }
type Answer = { data?: unknown; error?: { code?: string; message?: string; status?: number } | null }

const PENDING: Session = { data: null, isPending: true }
const SIGNED_OUT: Session = { data: null, isPending: false }
const SIGNED_IN: Session = { data: { user: { id: '1' } }, isPending: false }

let session = SIGNED_OUT
const authClient = {
  useSession: mock(() => session),
  signIn: { email: mock(async (_input: unknown): Promise<Answer> => ({ data: null, error: null })) },
  signUp: { email: mock(async (_input: unknown): Promise<Answer> => ({ data: { token: 't' }, error: null })) },
  resetPassword: mock(async (_input: unknown): Promise<Answer> => ({ data: null, error: null })),
  requestPasswordReset: mock(async (_input: unknown): Promise<Answer> => ({ data: null, error: null })),
}

mock.module('../src/features/auth/lib/auth-client', () => ({ authClient }))
const { ForgotPasswordPage, ResetPasswordPage, SignInPage, SignUpPage } = await import('../src/features/auth')

const WEB = 'http://web.test:3000'
const HOME = `${env.PUBLIC_ADMIN_URL}/`
const STATUS = 'Verificando sua sessão…'

let assign: Mock<(url: string | URL) => void>

beforeEach(() => {
  session = SIGNED_OUT
  // happy-dom starts on about:blank, where history.replaceState cannot set a path: the web's origin first.
  ;(window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL(`${WEB}/`)
  for (const call of [
    authClient.signIn.email,
    authClient.signUp.email,
    authClient.resetPassword,
    authClient.requestPasswordReset,
  ])
    call.mockClear()
  assign = spyOn(window.location, 'assign').mockImplementation(() => {})
})

afterEach(() => {
  assign.mockRestore()
})

const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0))
const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const submit = async (name: RegExp) => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }))
    await nextTask()
  })
}

describe('the sign-in page', () => {
  test('the HTML of the build holds the session status and no form', () => {
    session = PENDING
    const html = renderToString(<SignInPage />)
    expect(html).toContain(STATUS)
    expect(html).not.toContain('<form')
  })

  test('a signed-in visitor never sees the form and goes to the admin home', async () => {
    session = SIGNED_IN
    render(<SignInPage />)
    expect(screen.getByRole('status').textContent).toBe(STATUS)
    await act(nextTask)
    expect(assign).toHaveBeenCalledWith(HOME)
  })

  test('an email the native check accepts but the auth family refuses stays on the page and never call the api', async () => {
    render(<SignInPage />)
    type(/^E-mail/, 'ana@example')
    type(/^Senha/, 'x')
    await submit(/^Entrar$/)
    expect(screen.getByText('Informe um e-mail válido.')).toBeTruthy()
    expect(authClient.signIn.email).not.toHaveBeenCalled()
  })

  test('valid credentials sign in with the trimmed email and go to the admin home, ignoring any ?redirect=', async () => {
    window.history.replaceState(
      null,
      '',
      `/sign-in?${new URLSearchParams({ redirect: `${env.PUBLIC_ADMIN_URL}/users` })}`,
    )
    const { rerender } = render(<SignInPage />)
    type(/^E-mail/, ' ana@example.com ')
    type(/^Senha/, 'senha-forte-1')
    await submit(/^Entrar$/)
    expect(authClient.signIn.email).toHaveBeenCalledWith({ email: 'ana@example.com', password: 'senha-forte-1' }) // gitleaks:allow
    // The page never navigates by itself (#93): the session store sees the new session and the hook leaves, once.
    expect(assign).not.toHaveBeenCalled()
    session = SIGNED_IN
    rerender(<SignInPage />)
    await act(nextTask)
    expect(assign).toHaveBeenCalledTimes(1)
    expect(assign).toHaveBeenCalledWith(HOME)
  })

  test('the link to sign-up never carries a ?redirect=', () => {
    window.history.replaceState(null, '', '/sign-in?redirect=%2Fusers')
    render(<SignInPage />)
    expect(screen.getByRole('link', { name: 'Criar conta' }).getAttribute('href')).toBe('/sign-up')
  })

  test('refused credentials show the message of the auth family and stay', async () => {
    authClient.signIn.email.mockResolvedValueOnce({ error: { code: 'INVALID_EMAIL_OR_PASSWORD', status: 401 } })
    render(<SignInPage />)
    type(/^E-mail/, 'ana@example.com')
    type(/^Senha/, 'errada-123')
    await submit(/^Entrar$/)
    expect(screen.getByRole('alert').textContent).toContain('E-mail ou senha')
    expect(assign).not.toHaveBeenCalled()
  })

  test('the sixth attempt after five failures (429 TOO_MANY_ATTEMPTS) shows the pt-BR message of the limit and stays', async () => {
    authClient.signIn.email.mockResolvedValueOnce({
      error: { code: 'TOO_MANY_ATTEMPTS', status: 429, message: 'Too many failed sign-ins for this email.' },
    })
    render(<SignInPage />)
    type(/^E-mail/, 'ana@example.com')
    type(/^Senha/, 'senha-certa-1')
    await submit(/^Entrar$/)
    expect(screen.getByRole('alert').textContent).toContain(
      'Muitas tentativas para este e-mail. Aguarde alguns minutos e tente de novo.',
    )
    expect(assign).not.toHaveBeenCalled()
  })
})

describe('the sign-up page', () => {
  const fill = () => {
    type(/^Nome/, 'Ana')
    type(/^E-mail/, 'ana@example.com')
    type(/^Senha/, 'senha-forte-1')
    type(/^Confirm/, 'senha-forte-1')
  }

  test('a session opened on sign-up goes to the admin home, once', async () => {
    const { rerender } = render(<SignUpPage />)
    fill()
    await submit(/^Criar conta$/)
    expect(authClient.signUp.email).toHaveBeenCalledWith({
      name: 'Ana',
      email: 'ana@example.com',
      password: 'senha-forte-1', // gitleaks:allow
      callbackURL: HOME,
    })
    expect(assign).not.toHaveBeenCalled()
    session = SIGNED_IN
    rerender(<SignUpPage />)
    await act(nextTask)
    expect(assign).toHaveBeenCalledTimes(1)
    expect(assign).toHaveBeenCalledWith(HOME)
  })

  test('verification required: shows the check-email screen and never navigates', async () => {
    authClient.signUp.email.mockResolvedValueOnce({ data: { token: null }, error: null })
    render(<SignUpPage />)
    fill()
    await submit(/^Criar conta$/)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Confirme seu e-mail')
    expect(screen.getByRole('status').textContent).toContain('Confira sua caixa de entrada.')
    expect(assign).not.toHaveBeenCalled()
  })

  test('a password of 129 characters is refused on the field and never reaches the api', async () => {
    render(<SignUpPage />)
    fill()
    type(/^Senha/, 'x'.repeat(129))
    type(/^Confirm/, 'x'.repeat(129))
    await submit(/^Criar conta$/)
    expect(screen.getByText('A senha pode ter no máximo 128 caracteres.')).toBeTruthy()
    expect(authClient.signUp.email).not.toHaveBeenCalled()
  })

  test('an invalid field is named under that field, and the sign-up never reaches the api', async () => {
    render(<SignUpPage />)
    fill()
    type(/^Nome/, '   ')
    await submit(/^Criar conta$/)
    expect(screen.getByLabelText(/^Nome/).getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText('Informe seu nome.')).toBeTruthy()
    expect(screen.getByLabelText(/^E-mail/).getAttribute('aria-invalid')).not.toBe('true')
    expect(authClient.signUp.email).not.toHaveBeenCalled()
  })

  test('a refused sign-up shows the alert and never marks the email field, so it never tells an email has an account', async () => {
    authClient.signUp.email.mockResolvedValueOnce({ error: { code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL' } })
    render(<SignUpPage />)
    fill()
    await submit(/^Criar conta$/)
    expect(screen.getByRole('alert')).toBeTruthy()
    expect(screen.getByLabelText(/^E-mail/).getAttribute('aria-invalid')).not.toBe('true')
    expect(assign).not.toHaveBeenCalled()
  })
})

describe('the reset password page', () => {
  const fill = () => {
    type(/^Nova senha/, 'nova-senha-3')
    type(/^Confirm/, 'nova-senha-3')
  }

  test('the HTML of the build holds no form, so the token never reaches it', () => {
    expect(renderToString(<ResetPasswordPage />)).not.toContain('<form')
  })

  test('takes the token from the URL, drops it from the address bar, and goes to sign-in on success', async () => {
    window.history.replaceState(null, '', '/reset-password?token=abc')
    render(<ResetPasswordPage />)
    await act(nextTask)
    expect(window.location.search).toBe('')
    fill()
    await submit(/^Redefinir senha$/)
    expect(authClient.resetPassword).toHaveBeenCalledWith({ newPassword: 'nova-senha-3', token: 'abc' })
    expect(assign).toHaveBeenCalledWith('/sign-in')
  })

  test('without a token says the link is invalid and never calls the api', async () => {
    window.history.replaceState(null, '', '/reset-password')
    render(<ResetPasswordPage />)
    await act(nextTask)
    expect(screen.getByRole('alert').textContent).toContain('Este link é inválido ou expirou')
    expect(screen.getByRole('link', { name: 'Pedir um novo link' }).getAttribute('href')).toBe('/forgot-password')
    fill()
    await submit(/^Redefinir senha$/)
    expect(authClient.resetPassword).not.toHaveBeenCalled()
  })
})

describe('the forgot password page', () => {
  test('sends the reset link to /reset-password on the web origin, then says to check the inbox', async () => {
    render(<ForgotPasswordPage />)
    type(/^E-mail/, ' ana@example.com ')
    await submit(/^Enviar link$/)
    expect(authClient.requestPasswordReset).toHaveBeenCalledWith({
      email: 'ana@example.com',
      redirectTo: `${WEB}/reset-password`,
    })
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Confira seu e-mail')
    expect(
      screen.getByText('Se houver uma conta com ana@example.com, enviamos um link para redefinir a senha.'),
    ).toBeTruthy()
  })

  test('"Reenviar e-mail" asks for the link again for the same address', async () => {
    render(<ForgotPasswordPage />)
    type(/^E-mail/, ' ana@example.com ')
    await submit(/^Enviar link$/)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Reenviar e-mail' }))
    })
    expect(authClient.requestPasswordReset).toHaveBeenCalledTimes(2)
    expect(authClient.requestPasswordReset).toHaveBeenLastCalledWith({
      email: 'ana@example.com',
      redirectTo: `${WEB}/reset-password`,
    })
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Confira seu e-mail')
  })

  test('a failed request shows the message and stays on the form', async () => {
    authClient.requestPasswordReset.mockResolvedValueOnce({ error: { status: 429 } })
    render(<ForgotPasswordPage />)
    type(/^E-mail/, 'ana@example.com')
    await submit(/^Enviar link$/)
    expect(screen.getByRole('alert')).toBeTruthy()
    expect(screen.getByRole('button', { name: /^Enviar link$/ })).toBeTruthy()
  })
})
