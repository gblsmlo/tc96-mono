import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import type { AuthApi } from '../src/features/auth/lib/errors'
import { cleanup, fireEvent, LoginForm, type RenderResult, render, waitFor } from './dom'

// Queries come from the render result, not `screen`: `screen` binds to `document.body` when Testing
// Library is imported, which is before the DOM exists in a test file that imports it statically.

const adminUrl = 'http://localhost:4000'

function fakeClient(result: Awaited<ReturnType<AuthApi['signIn']['email']>>) {
  const signIn = mock(async (_input: { email: string; password: string }) => result)
  const client: AuthApi = {
    signIn: { email: signIn },
    signUp: { email: async () => ({ error: null }) },
  }
  return { client, signIn }
}

function fill(view: RenderResult, email: string, password: string) {
  fireEvent.input(view.getByLabelText('E-mail'), { target: { value: email } })
  fireEvent.input(view.getByLabelText('Senha'), { target: { value: password } })
  fireEvent.click(view.getByRole('button', { name: 'Entrar' }))
}

beforeEach(() => window.history.pushState({}, '', '/login'))
afterEach(cleanup)

describe('LoginForm', () => {
  test('follows ?redirect= on the admin after a successful sign-in', async () => {
    window.history.pushState({}, '', '/login?redirect=/agenda')
    const { client, signIn } = fakeClient({ error: null })
    const navigate = mock((_url: string) => {})
    const view = render(<LoginForm adminUrl={adminUrl} client={client} navigate={navigate} />)

    fill(view, 'ana@example.com', 'segredo123')

    await waitFor(() => expect(navigate).toHaveBeenCalledWith('http://localhost:4000/agenda'))
    expect(signIn).toHaveBeenCalledWith({ email: 'ana@example.com', password: 'segredo123' })
  })

  test('goes to the admin home without ?redirect=', async () => {
    const { client } = fakeClient({ error: null })
    const navigate = mock((_url: string) => {})
    const view = render(<LoginForm adminUrl={adminUrl} client={client} navigate={navigate} />)

    fill(view, 'ana@example.com', 'segredo123')

    await waitFor(() => expect(navigate).toHaveBeenCalledWith(adminUrl))
  })

  test('ignores a ?redirect= that leaves the admin', async () => {
    window.history.pushState({}, '', '/login?redirect=http://evil.example/x')
    const { client } = fakeClient({ error: null })
    const navigate = mock((_url: string) => {})
    const view = render(<LoginForm adminUrl={adminUrl} client={client} navigate={navigate} />)

    fill(view, 'ana@example.com', 'segredo123')

    await waitFor(() => expect(navigate).toHaveBeenCalledWith(adminUrl))
  })

  test('shows a pt-BR message and does not navigate on a wrong password', async () => {
    const { client } = fakeClient({
      error: { code: 'INVALID_EMAIL_OR_PASSWORD', message: 'Invalid email or password', status: 401 },
    })
    const navigate = mock((_url: string) => {})
    const view = render(<LoginForm adminUrl={adminUrl} client={client} navigate={navigate} />)

    fill(view, 'ana@example.com', 'errada')

    expect(await view.findByText('E-mail ou senha incorretos.')).toBeTruthy()
    expect(navigate).not.toHaveBeenCalled()
  })

  test('shows a pt-BR message when the call itself fails', async () => {
    const client: AuthApi = {
      signIn: {
        email: async () => {
          throw new Error('network down')
        },
      },
      signUp: { email: async () => ({ error: null }) },
    }
    const navigate = mock((_url: string) => {})
    const view = render(<LoginForm adminUrl={adminUrl} client={client} navigate={navigate} />)

    fill(view, 'ana@example.com', 'segredo123')

    expect(await view.findByText('Não foi possível concluir agora. Tente novamente.')).toBeTruthy()
    expect(navigate).not.toHaveBeenCalled()
  })

  test('shows field errors and makes no call for an invalid e-mail or an empty password', async () => {
    const { client, signIn } = fakeClient({ error: null })
    const view = render(<LoginForm adminUrl={adminUrl} client={client} navigate={() => {}} />)

    fill(view, 'not-an-email', '')

    expect(await view.findByText('Informe um e-mail válido.')).toBeTruthy()
    expect(view.getByText('Informe a senha.')).toBeTruthy()
    expect(signIn).not.toHaveBeenCalled()
  })

  test('keeps ?redirect= on the link to sign-up', () => {
    window.history.pushState({}, '', '/login?redirect=/agenda')
    const { client } = fakeClient({ error: null })
    const view = render(<LoginForm adminUrl={adminUrl} client={client} />)

    expect(view.getByRole('link', { name: 'Criar conta' }).getAttribute('href')).toBe('/signup?redirect=%2Fagenda')
  })
})
