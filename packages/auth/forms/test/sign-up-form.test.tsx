import { describe, expect, mock, test } from 'bun:test'
import { type AuthFeedbackToast, authFeedback } from '@tc96/auth-actions'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { InputHTMLAttributes } from 'react'
import type { AuthFormLabels } from '../src/auth-form-labels'
import { AuthFormsProvider } from '../src/auth-forms-provider'
import type { AuthFormsUi } from '../src/auth-forms-ui'
import { SignUpForm } from '../src/sign-up-form'
import { fakeAuthClient, fakeUi, fieldOf, useFieldId } from './fake-auth-forms-ui'

const TAKEN = {
  error: { code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL', message: 'User already exists. Use another email.' },
}
const TAKEN_MESSAGE = 'Este e-mail já está cadastrado. Tente entrar.'

const renderSignUp = ({
  ui = fakeUi(),
  client = fakeAuthClient(),
  labels,
}: { ui?: AuthFormsUi; client?: ReturnType<typeof fakeAuthClient>; labels?: Partial<AuthFormLabels> } = {}) => {
  const onSuccess = mock(() => {})
  const onError = mock((_result: unknown) => {})
  render(
    <AuthFormsProvider ui={ui}>
      <SignUpForm client={client} labels={labels} onError={onError} onSuccess={onSuccess} />
    </AuthFormsProvider>,
  )
  return { client, onError, onSuccess, ui }
}

/** An Input that ignores `type`, so no value sanitization of the DOM hides what the form sends. */
function TextInput({ type: _type, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input id={useFieldId()} {...props} type="text" />
}

const fill = async (name: string, email: string, password: string) => {
  const user = userEvent.setup()
  if (name) await user.type(screen.getByLabelText('Nome'), name)
  if (email) await user.type(screen.getByLabelText('Email'), email)
  if (password) await user.type(screen.getByLabelText('Senha'), password)
  await user.click(screen.getByRole('button', { name: 'Criar conta' }))
}

describe('SignUpForm: render', () => {
  test('outside AuthFormsProvider throws the message that names it', () => {
    expect(() => render(<SignUpForm client={fakeAuthClient()} onSuccess={() => {}} />)).toThrow(
      'useAuthFormsUi: wrap the form in <AuthFormsProvider ui={...}>',
    )
  })

  test('shows name, email and password in this order, with the default pt-BR labels and placeholders', () => {
    renderSignUp()

    expect(Array.from(document.querySelectorAll('[data-name]'), (field) => field.getAttribute('data-name'))).toEqual([
      'name',
      'email',
      'password',
    ])
    expect(screen.getByLabelText('Nome')).toBe(fieldOf('name').querySelector('input') as HTMLElement)
    expect(screen.getByLabelText('Email')).toBe(fieldOf('email').querySelector('input') as HTMLElement)
    expect(screen.getByLabelText('Senha')).toBe(fieldOf('password').querySelector('input') as HTMLElement)
    expect(screen.getByPlaceholderText('Seu nome')).toBe(screen.getByLabelText('Nome'))
    expect(screen.getByPlaceholderText('voce@empresa.com')).toBe(screen.getByLabelText('Email'))
    expect(screen.getByPlaceholderText('Crie uma senha')).toBe(screen.getByLabelText('Senha'))
    expect(screen.getByRole('button', { name: 'Criar conta' }).getAttribute('type')).toBe('submit')
  })

  test('a partial labels overrides its keys and keeps the other defaults', () => {
    renderSignUp({
      labels: { name: 'Nome completo', newPasswordPlaceholder: 'Mínimo de 8 caracteres', signUp: 'Cadastrar' },
    })

    expect(screen.getByLabelText('Nome completo')).toBe(screen.getByPlaceholderText('Seu nome'))
    expect(screen.queryByLabelText('Nome')).toBeNull()
    expect(screen.getByLabelText('Email')).toBe(screen.getByPlaceholderText('voce@empresa.com'))
    expect(screen.getByLabelText('Senha')).toBe(screen.getByPlaceholderText('Mínimo de 8 caracteres'))
    expect(screen.getByRole('button', { name: 'Cadastrar' })).toBeDefined()
  })

  test('the fields keep type, autoComplete and inputMode of the web', () => {
    renderSignUp()
    const name = screen.getByLabelText('Nome')
    const email = screen.getByLabelText('Email')
    const password = screen.getByLabelText('Senha')

    expect([name.getAttribute('type'), name.getAttribute('autocomplete'), name.hasAttribute('inputmode')]).toEqual([
      'text',
      'name',
      false,
    ])
    expect([email.getAttribute('type'), email.getAttribute('autocomplete'), email.getAttribute('inputmode')]).toEqual([
      'email',
      'email',
      'email',
    ])
    expect([password.getAttribute('type'), password.getAttribute('autocomplete')]).toEqual(['password', 'new-password'])
  })

  test('with PasswordInput the password field is the injected one', () => {
    function PasswordInput(props: InputHTMLAttributes<HTMLInputElement>) {
      return <input id={useFieldId()} {...props} data-password-input="" type="password" />
    }
    renderSignUp({ ui: fakeUi({ PasswordInput }) })
    const password = screen.getByLabelText('Senha')

    expect(password.hasAttribute('data-password-input')).toBe(true)
    expect(password.getAttribute('autocomplete')).toBe('new-password')
  })
})

describe('SignUpForm: submit', () => {
  test('calls the client with name and email trimmed, then notify(success) and onSuccess', async () => {
    const order: string[] = []
    const notify = mock((_toast: AuthFeedbackToast) => {
      order.push('notify')
    })
    const { client, onError, onSuccess } = renderSignUp({ ui: fakeUi({ Input: TextInput, notify }) })
    onSuccess.mockImplementation(() => order.push('onSuccess'))

    await fill(' Ana ', '  ana@example.com  ', '12345678')

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1))
    expect(client.signUp.email).toHaveBeenCalledWith({ name: 'Ana', email: 'ana@example.com', password: '12345678' })
    expect(notify).toHaveBeenCalledWith(authFeedback.signUp.success)
    expect(order).toEqual(['notify', 'onSuccess'])
    expect(onError).not.toHaveBeenCalled()
  })

  test('a taken email shows the error on the email field, notifies the failure and calls onError', async () => {
    const { onError, onSuccess, ui } = renderSignUp({ client: fakeAuthClient(TAKEN) })

    await fill('Ana', 'ana@example.com', '12345678')

    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(fieldOf('email').hasAttribute('data-invalid')).toBe(true))
    expect(fieldOf('email').querySelector('p[data-match]')?.textContent).toBe(TAKEN_MESSAGE)
    expect(fieldOf('name').hasAttribute('data-invalid')).toBe(false)
    expect(fieldOf('password').hasAttribute('data-invalid')).toBe(false)
    expect(ui.notify).toHaveBeenCalledTimes(1)
    expect(ui.notify).toHaveBeenCalledWith(authFeedback.signUp.failure(TAKEN_MESSAGE))
    expect(onError).toHaveBeenCalledWith({
      ok: false,
      code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL',
      message: TAKEN_MESSAGE,
      field: 'email',
    })
    expect(onSuccess).not.toHaveBeenCalled()
  })

  test('another failure notifies it and leaves the fields without an error', async () => {
    const { onError, ui } = renderSignUp({ client: fakeAuthClient({ error: { message: 'Server down' } }) })

    await fill('Ana', 'ana@example.com', '12345678')

    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
    expect(ui.notify).toHaveBeenCalledWith(authFeedback.signUp.failure('Server down'))
    expect(document.querySelectorAll('[data-invalid]')).toHaveLength(0)
  })

  test('a short password shows the validator error and never calls the client', async () => {
    const { client } = renderSignUp()

    await fill('Ana', 'ana@example.com', '1234')

    await waitFor(() => expect(fieldOf('password').hasAttribute('data-invalid')).toBe(true))
    expect(fieldOf('password').querySelector('p[data-match]')?.textContent).toBe(
      'A senha precisa ter ao menos 8 caracteres.',
    )
    expect(client.signUp.email).not.toHaveBeenCalled()
  })

  test('after a taken email, editing the email field clears its error', async () => {
    renderSignUp({ client: fakeAuthClient(TAKEN) })
    await fill('Ana', 'ana@example.com', '12345678')
    await waitFor(() => expect(fieldOf('email').hasAttribute('data-invalid')).toBe(true))

    await userEvent.setup().type(screen.getByLabelText('Email'), 'm')

    await waitFor(() => expect(fieldOf('email').hasAttribute('data-invalid')).toBe(false))
    expect(fieldOf('email').querySelector('p')).toBeNull()
  })

  test('an empty name shows the name validator error and never calls the client', async () => {
    const { client } = renderSignUp()

    await fill('', 'ana@example.com', '12345678')

    await waitFor(() => expect(fieldOf('name').hasAttribute('data-invalid')).toBe(true))
    expect(fieldOf('name').querySelector('p[data-match]')?.textContent).toBe('Informe seu nome.')
    expect(fieldOf('email').hasAttribute('data-invalid')).toBe(false)
    expect(client.signUp.email).not.toHaveBeenCalled()
  })

  test('a bad email shows the email validator error and never calls the client', async () => {
    const { client } = renderSignUp()

    await fill('Ana', 'ana@example', '12345678')

    await waitFor(() => expect(fieldOf('email').hasAttribute('data-invalid')).toBe(true))
    expect(fieldOf('email').querySelector('p[data-match]')?.textContent).toBe('Informe um e-mail válido.')
    expect(fieldOf('name').hasAttribute('data-invalid')).toBe(false)
    expect(client.signUp.email).not.toHaveBeenCalled()
  })
})
