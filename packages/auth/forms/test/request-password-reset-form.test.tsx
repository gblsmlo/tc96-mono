import { describe, expect, mock, test } from 'bun:test'
import { type AuthClientResponse, type AuthFeedbackToast, authFeedback } from '@tc96/auth-actions'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { InputHTMLAttributes } from 'react'
import type { AuthFormLabels } from '../src/auth-form-labels'
import { AuthFormsProvider } from '../src/auth-forms-provider'
import type { AuthFormsUi } from '../src/auth-forms-ui'
import { RequestPasswordResetForm } from '../src/request-password-reset-form'
import { fakeAuthClient, fakeUi, fieldOf, useFieldId } from './fake-auth-forms-ui'

const RESET_PAGE = 'http://localhost:3000/reset-password'
const RATE_LIMITED = { error: { message: 'Too many requests. Please try again later.', status: 429 } }
const TOO_MANY = 'Muitas tentativas seguidas. Aguarde alguns instantes e tente de novo.'

const renderRequest = ({
  ui = fakeUi(),
  client = fakeAuthClient(),
  labels,
  notifySuccess,
}: {
  ui?: AuthFormsUi
  client?: ReturnType<typeof fakeAuthClient>
  labels?: Partial<AuthFormLabels>
  notifySuccess?: boolean
} = {}) => {
  const onSuccess = mock(() => {})
  const onError = mock((_result: unknown) => {})
  render(
    <AuthFormsProvider ui={ui}>
      <RequestPasswordResetForm
        client={client}
        labels={labels}
        onError={onError}
        onSuccess={onSuccess}
        redirectTo={RESET_PAGE}
        {...(notifySuccess === undefined ? {} : { notifySuccess })}
      />
    </AuthFormsProvider>,
  )
  return { client, onError, onSuccess, ui }
}

/** An Input that ignores `type`, so no value sanitization of the DOM hides what the form sends. */
function TextInput({ type: _type, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input id={useFieldId()} {...props} type="text" />
}

const fill = async (email: string) => {
  const user = userEvent.setup()
  if (email) await user.type(screen.getByLabelText('Email'), email)
  await user.click(screen.getByRole('button', { name: 'Enviar link' }))
}

describe('RequestPasswordResetForm: render', () => {
  test('outside AuthFormsProvider throws the message that names it', () => {
    expect(() =>
      render(<RequestPasswordResetForm client={fakeAuthClient()} onSuccess={() => {}} redirectTo={RESET_PAGE} />),
    ).toThrow('useAuthFormsUi: wrap the form in <AuthFormsProvider ui={...}>')
  })

  test('shows the labelled email field and the submit button, with the pt-BR defaults', () => {
    renderRequest()
    const email = screen.getByLabelText('Email')

    expect(email).toBe(fieldOf('email').querySelector('input') as HTMLElement)
    expect(screen.getByPlaceholderText('voce@empresa.com')).toBe(email)
    expect([email.getAttribute('type'), email.getAttribute('autocomplete'), email.getAttribute('inputmode')]).toEqual([
      'email',
      'email',
      'email',
    ])
    expect(screen.getByRole('button', { name: 'Enviar link' }).getAttribute('type')).toBe('submit')
    const form = document.querySelector('form')
    expect(form?.noValidate).toBe(true)
    expect(form?.className).toBe('flex flex-col gap-5')
  })

  test('at rest the input is neither invalid nor described', () => {
    renderRequest()
    const email = screen.getByLabelText('Email')

    expect(email.hasAttribute('aria-invalid')).toBe(false)
    expect(email.hasAttribute('aria-describedby')).toBe(false)
    expect(document.querySelectorAll('[data-invalid]')).toHaveLength(0)
  })

  test('labels override the defaults', () => {
    renderRequest({ labels: { email: 'E-mail da conta', requestPasswordReset: 'Receber link' } })

    expect(screen.getByLabelText('E-mail da conta')).toBeDefined()
    expect(screen.getByRole('button', { name: 'Receber link' })).toBeDefined()
  })
})

describe('RequestPasswordResetForm: submit', () => {
  test('calls the client with the email trimmed and redirectTo, then notify(success) and onSuccess', async () => {
    const order: string[] = []
    const notify = mock((_toast: AuthFeedbackToast) => {
      order.push('notify')
    })
    const { client, onError, onSuccess } = renderRequest({ ui: fakeUi({ Input: TextInput, notify }) })
    onSuccess.mockImplementation(() => order.push('onSuccess'))

    await fill('  ana@example.com  ')

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1))
    expect(client.requestPasswordReset).toHaveBeenCalledWith({ email: 'ana@example.com', redirectTo: RESET_PAGE })
    expect(notify).toHaveBeenCalledWith(authFeedback.requestPasswordReset.success)
    expect(order).toEqual(['notify', 'onSuccess'])
    expect(onError).not.toHaveBeenCalled()
  })

  test('with notifySuccess={false}, success calls onSuccess without a toast', async () => {
    const { onSuccess, ui } = renderRequest({ notifySuccess: false })

    await fill('ana@example.com')

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1))
    expect(ui.notify).not.toHaveBeenCalled()
  })

  test('the rate limiter notifies the failure in pt-BR and calls onError, never onSuccess', async () => {
    const { onError, onSuccess, ui } = renderRequest({ client: fakeAuthClient(RATE_LIMITED), notifySuccess: false })

    await fill('ana@example.com')

    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
    expect(onError).toHaveBeenCalledWith({ ok: false, message: TOO_MANY })
    expect(ui.notify).toHaveBeenCalledTimes(1)
    expect(ui.notify).toHaveBeenCalledWith(authFeedback.requestPasswordReset.failure(TOO_MANY))
    expect(onSuccess).not.toHaveBeenCalled()
  })

  test('no connection notifies the network failure and calls onError, never onSuccess', async () => {
    const client = fakeAuthClient()
    client.requestPasswordReset.mockImplementation(() => Promise.reject(new TypeError('fetch failed')))
    const { onError, onSuccess, ui } = renderRequest({ client })

    await fill('ana@example.com')

    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
    expect(onError).toHaveBeenCalledWith({ ok: false, message: 'Sem conexão com o servidor. Tente de novo.' })
    expect(ui.notify).toHaveBeenCalledWith(
      authFeedback.requestPasswordReset.failure('Sem conexão com o servidor. Tente de novo.'),
    )
    expect(onSuccess).not.toHaveBeenCalled()
  })

  test('an untrusted redirectTo notifies its pt-BR message', async () => {
    const { onError, ui } = renderRequest({
      client: fakeAuthClient({ error: { code: 'INVALID_REDIRECT_URL', message: 'Invalid redirectURL' } }),
    })

    await fill('ana@example.com')

    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
    expect(ui.notify).toHaveBeenCalledWith(
      authFeedback.requestPasswordReset.failure('O endereço de retorno não é permitido. Fale com o suporte.'),
    )
  })

  test('a server without a reset sender notifies its pt-BR message', async () => {
    const { onError, ui } = renderRequest({ client: fakeAuthClient({ error: { code: 'RESET_PASSWORD_DISABLED' } }) })

    await fill('ana@example.com')

    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
    expect(ui.notify).toHaveBeenCalledWith(
      authFeedback.requestPasswordReset.failure('A redefinição de senha não está disponível no momento.'),
    )
  })

  test('a bad email shows the error bound to the input (aria-describedby) and never calls the client', async () => {
    const { client } = renderRequest()

    await fill('ana@example')

    await waitFor(() => expect(fieldOf('email').hasAttribute('data-invalid')).toBe(true))
    const error = fieldOf('email').querySelector('p[data-match]')
    expect(error?.textContent).toBe('Informe um e-mail válido.')
    expect(error?.id).toBeTruthy()
    const email = screen.getByRole('textbox', { name: 'Email', description: 'Informe um e-mail válido.' })
    expect(email.getAttribute('aria-describedby')).toBe(error?.id ?? null)
    expect(email.getAttribute('aria-invalid')).toBe('true')
    expect(client.requestPasswordReset).not.toHaveBeenCalled()
  })

  test('fixing the email clears the error and its description', async () => {
    renderRequest()
    await fill('')
    await waitFor(() => expect(fieldOf('email').hasAttribute('data-invalid')).toBe(true))

    await userEvent.setup().type(screen.getByLabelText('Email'), 'ana@example.com')

    await waitFor(() => expect(fieldOf('email').hasAttribute('data-invalid')).toBe(false))
    expect(screen.getByLabelText('Email').hasAttribute('aria-describedby')).toBe(false)
  })

  test('the button is loading while the request runs, and stops when it settles', async () => {
    const client = fakeAuthClient()
    let settle: (response: AuthClientResponse) => void = () => {}
    client.requestPasswordReset.mockImplementation(() => new Promise((resolve) => (settle = resolve)))
    const { onSuccess } = renderRequest({ client })
    const button = screen.getByRole('button', { name: 'Enviar link' })

    await fill('ana@example.com')

    await waitFor(() => expect(button.hasAttribute('data-loading')).toBe(true))
    expect(onSuccess).not.toHaveBeenCalled()
    settle({ error: null })
    await waitFor(() => expect(button.hasAttribute('data-loading')).toBe(false))
    expect(onSuccess).toHaveBeenCalledTimes(1)
  })
})
