import { describe, expect, mock, test } from 'bun:test'
import { type AuthClientResponse, type AuthFeedbackToast, authFeedback } from '@tc96/auth-actions'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { InputHTMLAttributes } from 'react'
import type { AuthFormLabels } from '../src/auth-form-labels'
import { AuthFormsProvider } from '../src/auth-forms-provider'
import type { AuthFormsUi } from '../src/auth-forms-ui'
import { ResetPasswordForm } from '../src/reset-password-form'
import { fakeAuthClient, fakeUi, fieldOf, useFieldId } from './fake-auth-forms-ui'

const USED_TOKEN = { error: { code: 'INVALID_TOKEN', message: 'Invalid token', status: 400 } }
const INVALID_LINK = 'Este link é inválido ou expirou. Peça um novo.'

const renderReset = ({
  ui = fakeUi(),
  client = fakeAuthClient(),
  labels,
  notifySuccess,
  token = 'tok-123',
}: {
  ui?: AuthFormsUi
  client?: ReturnType<typeof fakeAuthClient>
  labels?: Partial<AuthFormLabels>
  notifySuccess?: boolean
  token?: string
} = {}) => {
  const onSuccess = mock(() => {})
  const onError = mock((_result: unknown) => {})
  render(
    <AuthFormsProvider ui={ui}>
      <ResetPasswordForm
        client={client}
        labels={labels}
        onError={onError}
        onSuccess={onSuccess}
        token={token}
        {...(notifySuccess === undefined ? {} : { notifySuccess })}
      />
    </AuthFormsProvider>,
  )
  return { client, onError, onSuccess, ui }
}

const fill = async (password: string) => {
  const user = userEvent.setup()
  if (password) await user.type(screen.getByLabelText('Nova senha'), password)
  await user.click(screen.getByRole('button', { name: 'Redefinir senha' }))
}

/** The element the input's `aria-describedby` points at. */
const descriptionOf = (input: HTMLElement) => {
  const id = input.getAttribute('aria-describedby')
  return id ? document.getElementById(id) : null
}

describe('ResetPasswordForm: render', () => {
  test('outside AuthFormsProvider throws the message that names it', () => {
    expect(() => render(<ResetPasswordForm client={fakeAuthClient()} onSuccess={() => {}} token="t" />)).toThrow(
      'useAuthFormsUi: wrap the form in <AuthFormsProvider ui={...}>',
    )
  })

  test('shows the labelled new password as a password input with new-password, and the submit button', () => {
    renderReset()
    const password = screen.getByLabelText('Nova senha')

    expect(password).toBe(fieldOf('password').querySelector('input') as HTMLElement)
    expect(screen.getByPlaceholderText('Crie uma senha')).toBe(password)
    expect([password.getAttribute('type'), password.getAttribute('autocomplete')]).toEqual(['password', 'new-password'])
    expect(password.hasAttribute('aria-describedby')).toBe(false)
    expect(screen.getByRole('button', { name: 'Redefinir senha' }).getAttribute('type')).toBe('submit')
  })

  test('with PasswordInput the field is the injected one, and labels override the defaults', () => {
    function PasswordInput(props: InputHTMLAttributes<HTMLInputElement>) {
      return <input id={useFieldId()} {...props} data-password-input="" type="password" />
    }
    renderReset({ ui: fakeUi({ PasswordInput }), labels: { newPassword: 'Senha nova', resetPassword: 'Salvar' } })
    const password = screen.getByLabelText('Senha nova')

    expect(password.hasAttribute('data-password-input')).toBe(true)
    expect(password.getAttribute('autocomplete')).toBe('new-password')
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDefined()
  })
})

describe('ResetPasswordForm: submit', () => {
  test('calls the client with the token and the new password, then notify(success) and onSuccess', async () => {
    const order: string[] = []
    const notify = mock((_toast: AuthFeedbackToast) => {
      order.push('notify')
    })
    const { client, onError, onSuccess } = renderReset({ ui: fakeUi({ notify }), token: 'tok-from-url' })
    onSuccess.mockImplementation(() => order.push('onSuccess'))

    await fill('new password')

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1))
    expect(client.resetPassword).toHaveBeenCalledWith({ newPassword: 'new password', token: 'tok-from-url' })
    expect(notify).toHaveBeenCalledWith(authFeedback.resetPassword.success)
    expect(order).toEqual(['notify', 'onSuccess'])
    expect(onError).not.toHaveBeenCalled()
  })

  test('with notifySuccess={false}, success calls onSuccess without a toast', async () => {
    const { onSuccess, ui } = renderReset({ notifySuccess: false })

    await fill('12345678')

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1))
    expect(ui.notify).not.toHaveBeenCalled()
  })

  test('an expired or used token notifies the pt-BR failure and calls onError with INVALID_TOKEN', async () => {
    const { onError, onSuccess, ui } = renderReset({ client: fakeAuthClient(USED_TOKEN), notifySuccess: false })

    await fill('12345678')

    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
    expect(onError).toHaveBeenCalledWith({ ok: false, code: 'INVALID_TOKEN', message: INVALID_LINK })
    expect(ui.notify).toHaveBeenCalledTimes(1)
    expect(ui.notify).toHaveBeenCalledWith(authFeedback.resetPassword.failure(INVALID_LINK))
    expect(onSuccess).not.toHaveBeenCalled()
    // A link problem, not a field problem: the password field stays valid.
    expect(fieldOf('password').hasAttribute('data-invalid')).toBe(false)
  })

  test('an empty token fails as INVALID_TOKEN in pt-BR without calling the api', async () => {
    const { client, onError, onSuccess, ui } = renderReset({ token: '' })

    await fill('12345678')

    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
    expect(onError).toHaveBeenCalledWith({ ok: false, code: 'INVALID_TOKEN', message: INVALID_LINK })
    expect(ui.notify).toHaveBeenCalledWith(authFeedback.resetPassword.failure(INVALID_LINK))
    expect(client.resetPassword).not.toHaveBeenCalled()
    expect(onSuccess).not.toHaveBeenCalled()
  })

  test('no connection notifies the network failure, calls onError and stops loading', async () => {
    const client = fakeAuthClient()
    client.resetPassword.mockImplementation(() => Promise.reject(new TypeError('fetch failed')))
    const { onError, onSuccess, ui } = renderReset({ client })
    const button = screen.getByRole('button', { name: 'Redefinir senha' })

    await fill('12345678')

    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
    expect(onError).toHaveBeenCalledWith({ ok: false, message: 'Sem conexão com o servidor. Tente de novo.' })
    expect(ui.notify).toHaveBeenCalledWith(
      authFeedback.resetPassword.failure('Sem conexão com o servidor. Tente de novo.'),
    )
    expect(onSuccess).not.toHaveBeenCalled()
    await waitFor(() => expect(button.hasAttribute('data-loading')).toBe(false))
  })

  test('a password the server refuses notifies its pt-BR message', async () => {
    const { onError, ui } = renderReset({ client: fakeAuthClient({ error: { code: 'PASSWORD_TOO_LONG' } }) })

    await fill('12345678')

    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
    expect(ui.notify).toHaveBeenCalledWith(
      authFeedback.resetPassword.failure('A senha pode ter no máximo 128 caracteres.'),
    )
  })

  test('a short password shows the error bound to the input (aria-describedby) and never calls the client', async () => {
    const { client } = renderReset()

    await fill('1234')

    await waitFor(() => expect(fieldOf('password').hasAttribute('data-invalid')).toBe(true))
    const password = screen.getByLabelText('Nova senha')
    const error = fieldOf('password').querySelector('p[data-match]')
    expect(error?.textContent).toBe('A senha precisa ter ao menos 8 caracteres.')
    expect(descriptionOf(password)).toBe(error as HTMLElement)
    expect(password.getAttribute('aria-invalid')).toBe('true')
    expect(client.resetPassword).not.toHaveBeenCalled()
  })

  test('an empty submit asks for the password and never calls the client', async () => {
    const { client } = renderReset()

    await fill('')

    await waitFor(() => expect(fieldOf('password').hasAttribute('data-invalid')).toBe(true))
    expect(descriptionOf(screen.getByLabelText('Nova senha'))?.textContent).toBe(
      'A senha precisa ter ao menos 8 caracteres.',
    )
    expect(client.resetPassword).not.toHaveBeenCalled()
  })

  test('the button is loading while the request runs, and stops when it settles', async () => {
    const client = fakeAuthClient()
    let settle: (response: AuthClientResponse) => void = () => {}
    client.resetPassword.mockImplementation(() => new Promise((resolve) => (settle = resolve)))
    const { onSuccess } = renderReset({ client })
    const button = screen.getByRole('button', { name: 'Redefinir senha' })

    await fill('12345678')

    await waitFor(() => expect(button.hasAttribute('data-loading')).toBe(true))
    expect(onSuccess).not.toHaveBeenCalled()
    settle({ error: null })
    await waitFor(() => expect(button.hasAttribute('data-loading')).toBe(false))
    expect(onSuccess).toHaveBeenCalledTimes(1)
  })
})
