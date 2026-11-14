import { describe, expect, mock, test } from 'bun:test'
import { type AuthFeedbackToast, authFeedback } from '@tc96/auth-actions'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { InputHTMLAttributes } from 'react'
import type { AuthFormLabels } from '../src/auth-form-labels'
import { AuthFormsProvider } from '../src/auth-forms-provider'
import type { AuthFormsUi } from '../src/auth-forms-ui'
import { SignInForm } from '../src/sign-in-form'
import { fakeAuthClient, fakeUi, fieldOf, useFieldId } from './fake-auth-forms-ui'

const WRONG_PASSWORD = { error: { code: 'INVALID_EMAIL_OR_PASSWORD', message: 'Invalid email or password' } }

const renderSignIn = ({
  ui = fakeUi(),
  client = fakeAuthClient(),
  labels,
}: { ui?: AuthFormsUi; client?: ReturnType<typeof fakeAuthClient>; labels?: Partial<AuthFormLabels> } = {}) => {
  const onSuccess = mock(() => {})
  const onError = mock((_result: unknown) => {})
  render(
    <AuthFormsProvider ui={ui}>
      <SignInForm client={client} labels={labels} onError={onError} onSuccess={onSuccess} />
    </AuthFormsProvider>,
  )
  return { client, onError, onSuccess, ui }
}

/** An Input that ignores `type`, so no value sanitization of the DOM hides what the form sends. */
function TextInput({ type: _type, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input id={useFieldId()} {...props} type="text" />
}

const fill = async (email: string, password: string) => {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Email'), email)
  await user.type(screen.getByLabelText('Senha'), password)
  await user.click(screen.getByRole('button', { name: 'Entrar' }))
}

describe('SignInForm: render', () => {
  test('outside AuthFormsProvider throws the message that names it', () => {
    expect(() => render(<SignInForm client={fakeAuthClient()} onSuccess={() => {}} />)).toThrow(
      'useAuthFormsUi: wrap the form in <AuthFormsProvider ui={...}>',
    )
  })

  test('shows the default pt-BR labels and placeholders', () => {
    renderSignIn()

    const email = screen.getByLabelText('Email')
    const password = screen.getByLabelText('Senha')
    expect(email).toBe(fieldOf('email').querySelector('input') as HTMLElement)
    expect(password).toBe(fieldOf('password').querySelector('input') as HTMLElement)
    expect(screen.getByPlaceholderText('voce@empresa.com')).toBe(email)
    expect(screen.getByPlaceholderText('Sua senha')).toBe(password)
    expect(screen.getByRole('button', { name: 'Entrar' }).getAttribute('type')).toBe('submit')
  })

  test('a partial labels overrides its keys and keeps the other defaults', () => {
    renderSignIn({
      labels: { email: 'E-mail corporativo', passwordPlaceholder: 'Sua senha secreta', signIn: 'Acessar' },
    })

    expect(screen.getByLabelText('E-mail corporativo')).toBe(screen.getByPlaceholderText('voce@empresa.com'))
    expect(screen.getByLabelText('Senha')).toBe(screen.getByPlaceholderText('Sua senha secreta'))
    expect(screen.queryByLabelText('Email')).toBeNull()
    expect(screen.getByRole('button', { name: 'Acessar' })).toBeDefined()
  })

  test('the email field keeps type, autoComplete and inputMode of the web', () => {
    renderSignIn()
    const email = screen.getByLabelText('Email')

    expect(email.getAttribute('type')).toBe('email')
    expect(email.getAttribute('autocomplete')).toBe('email')
    expect(email.getAttribute('inputmode')).toBe('email')
  })

  test('without PasswordInput the password is Input with type="password"', () => {
    renderSignIn()
    const password = screen.getByLabelText('Senha')

    expect(password.getAttribute('type')).toBe('password')
    expect(password.getAttribute('autocomplete')).toBe('current-password')
  })

  test('with PasswordInput the password field is the injected one', () => {
    function PasswordInput(props: InputHTMLAttributes<HTMLInputElement>) {
      return <input id={useFieldId()} {...props} data-password-input="" type="password" />
    }
    renderSignIn({ ui: fakeUi({ PasswordInput }) })
    const password = screen.getByLabelText('Senha')

    expect(password.hasAttribute('data-password-input')).toBe(true)
    expect(password.getAttribute('autocomplete')).toBe('current-password')
  })

  test('the form is noValidate with the web class, and no Field starts invalid', () => {
    renderSignIn()
    const form = document.querySelector('form')

    expect(form?.noValidate).toBe(true)
    expect(form?.className).toBe('flex flex-col gap-5')
    expect(document.querySelectorAll('[data-invalid]')).toHaveLength(0)
  })
})

describe('SignInForm: submit', () => {
  test('calls the client with the email trimmed, then notify(success) and onSuccess', async () => {
    // A browser (and happy-dom) strips the spaces of a type="email" value itself: this Input renders as text, so the
    // spaces reach the form and only the action can trim them.
    const order: string[] = []
    const notify = mock((_toast: AuthFeedbackToast) => {
      order.push('notify')
    })
    const { client, onError, onSuccess } = renderSignIn({ ui: fakeUi({ Input: TextInput, notify }) })
    onSuccess.mockImplementation(() => order.push('onSuccess'))

    await fill('  ana@example.com  ', 'secret')

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1))
    expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('  ana@example.com  ')
    expect(client.signIn.email).toHaveBeenCalledWith({ email: 'ana@example.com', password: 'secret' })
    expect(notify).toHaveBeenCalledWith(authFeedback.signIn.success)
    expect(order).toEqual(['notify', 'onSuccess'])
    expect(onError).not.toHaveBeenCalled()
  })

  test('a wrong password notifies the failure and calls onError with the AuthResult', async () => {
    const { onError, onSuccess, ui } = renderSignIn({ client: fakeAuthClient(WRONG_PASSWORD) })

    await fill('ana@example.com', 'wrong')

    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
    expect(onError).toHaveBeenCalledWith({
      ok: false,
      code: 'INVALID_EMAIL_OR_PASSWORD',
      message: 'E-mail ou senha incorretos.',
    })
    expect(ui.notify).toHaveBeenCalledTimes(1)
    expect(ui.notify).toHaveBeenCalledWith(authFeedback.signIn.failure('E-mail ou senha incorretos.'))
    expect(onSuccess).not.toHaveBeenCalled()
  })

  test('without notify, no toast and the callbacks still run', async () => {
    const { notify: _notify, ...withoutNotify } = fakeUi()
    const { onSuccess } = renderSignIn({ ui: withoutNotify })

    await fill('ana@example.com', 'secret')

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1))
  })

  test('an empty submit shows the validators errors on the fields and never calls the client', async () => {
    const { client, onSuccess } = renderSignIn()
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    await waitFor(() => expect(fieldOf('email').hasAttribute('data-invalid')).toBe(true))
    expect(fieldOf('email').querySelector('p[data-match]')?.textContent).toBe('Informe um e-mail válido.')
    expect(fieldOf('password').hasAttribute('data-invalid')).toBe(true)
    expect(fieldOf('password').querySelector('p[data-match]')?.textContent).toBe('Informe sua senha.')
    expect(client.signIn.email).not.toHaveBeenCalled()
    expect(onSuccess).not.toHaveBeenCalled()
  })

  test('after the first submit, the error revalidates on change', async () => {
    renderSignIn()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    await waitFor(() => expect(fieldOf('email').hasAttribute('data-invalid')).toBe(true))

    await user.type(screen.getByLabelText('Email'), 'ana@example.com')

    await waitFor(() => expect(fieldOf('email').hasAttribute('data-invalid')).toBe(false))
    expect(fieldOf('email').querySelector('p')).toBeNull()
  })
})
