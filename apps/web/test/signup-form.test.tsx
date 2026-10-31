import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import type { AuthApi } from '../src/features/auth/lib/errors'
import { cleanup, fireEvent, type RenderResult, render, SignupForm, waitFor } from './dom'

// Queries come from the render result, not `screen` (see login-form.test.tsx).

const adminUrl = 'http://localhost:4000'

type SignUpInput = { name: string; email: string; password: string }

function fakeClient(result: Awaited<ReturnType<AuthApi['signUp']['email']>>) {
  const signUp = mock(async (_input: SignUpInput) => result)
  const client: AuthApi = {
    signIn: { email: async () => ({ error: null }) },
    signUp: { email: signUp },
  }
  return { client, signUp }
}

function fill(view: RenderResult, name: string, email: string, password: string) {
  fireEvent.input(view.getByLabelText('Nome'), { target: { value: name } })
  fireEvent.input(view.getByLabelText('E-mail'), { target: { value: email } })
  fireEvent.input(view.getByLabelText('Senha'), { target: { value: password } })
  fireEvent.click(view.getByRole('button', { name: 'Criar conta' }))
}

beforeEach(() => window.history.pushState({}, '', '/signup'))
afterEach(cleanup)

describe('SignupForm', () => {
  test('signs up, then goes to the admin home', async () => {
    const { client, signUp } = fakeClient({ error: null })
    const navigate = mock((_url: string) => {})
    const view = render(<SignupForm adminUrl={adminUrl} client={client} navigate={navigate} />)

    fill(view, 'Ana Souza', 'ana@example.com', 'segredo123')

    await waitFor(() => expect(navigate).toHaveBeenCalledWith(adminUrl))
    expect(signUp).toHaveBeenCalledWith({ name: 'Ana Souza', email: 'ana@example.com', password: 'segredo123' })
  })

  test('follows an admin ?redirect= after signing up', async () => {
    window.history.pushState({}, '', '/signup?redirect=/agenda')
    const { client } = fakeClient({ error: null })
    const navigate = mock((_url: string) => {})
    const view = render(<SignupForm adminUrl={adminUrl} client={client} navigate={navigate} />)

    fill(view, 'Ana Souza', 'ana@example.com', 'segredo123')

    await waitFor(() => expect(navigate).toHaveBeenCalledWith('http://localhost:4000/agenda'))
  })

  test('shows field errors and makes no call for an invalid e-mail or an empty name', async () => {
    const { client, signUp } = fakeClient({ error: null })
    const navigate = mock((_url: string) => {})
    const view = render(<SignupForm adminUrl={adminUrl} client={client} navigate={navigate} />)

    fill(view, '   ', 'not-an-email', 'segredo123')

    expect(await view.findByText('Informe um e-mail válido.')).toBeTruthy()
    expect(view.getByText('Informe seu nome.')).toBeTruthy()
    expect(signUp).not.toHaveBeenCalled()
    expect(navigate).not.toHaveBeenCalled()
  })

  test('refuses a password shorter than eight characters without calling the api', async () => {
    const { client, signUp } = fakeClient({ error: null })
    const view = render(<SignupForm adminUrl={adminUrl} client={client} navigate={() => {}} />)

    fill(view, 'Ana Souza', 'ana@example.com', 'curta')

    expect(await view.findByText('A senha deve ter ao menos 8 caracteres.')).toBeTruthy()
    expect(signUp).not.toHaveBeenCalled()
  })

  test('shows a pt-BR form message for an api error and does not navigate', async () => {
    const { client } = fakeClient({
      error: { code: 'USER_ALREADY_EXISTS', message: 'User already exists', status: 422 },
    })
    const navigate = mock((_url: string) => {})
    const view = render(<SignupForm adminUrl={adminUrl} client={client} navigate={navigate} />)

    fill(view, 'Ana Souza', 'ana@example.com', 'segredo123')

    expect(await view.findByText('Já existe uma conta com este e-mail.')).toBeTruthy()
    expect(navigate).not.toHaveBeenCalled()
  })

  test('falls back to a generic pt-BR message for an unknown api error', async () => {
    const { client } = fakeClient({ error: { message: 'Boom', status: 500 } })
    const view = render(<SignupForm adminUrl={adminUrl} client={client} navigate={() => {}} />)

    fill(view, 'Ana Souza', 'ana@example.com', 'segredo123')

    expect(await view.findByText('Não foi possível concluir agora. Tente novamente.')).toBeTruthy()
  })
})
