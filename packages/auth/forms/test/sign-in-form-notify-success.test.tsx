import { describe, expect, mock, test } from 'bun:test'
import { authFeedback } from '@tc96/auth-actions'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AuthFormsProvider } from '../src/auth-forms-provider'
import { SignInForm } from '../src/sign-in-form'
import { fakeAuthClient, fakeUi } from './fake-auth-forms-ui'

const WRONG_PASSWORD = { error: { code: 'INVALID_EMAIL_OR_PASSWORD', message: 'Invalid email or password' } }

/** Renders `SignInForm` with `notifySuccess` as given (left out when `undefined`), submits it, returns the doubles. */
const signIn = async ({
  notifySuccess,
  client = fakeAuthClient(),
}: { notifySuccess?: boolean; client?: ReturnType<typeof fakeAuthClient> } = {}) => {
  const ui = fakeUi()
  const onSuccess = mock(() => {})
  const onError = mock((_result: unknown) => {})
  render(
    <AuthFormsProvider ui={ui}>
      <SignInForm
        client={client}
        onError={onError}
        onSuccess={onSuccess}
        {...(notifySuccess === undefined ? {} : { notifySuccess })}
      />
    </AuthFormsProvider>,
  )
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Email'), 'ana@example.com')
  await user.type(screen.getByLabelText('Senha'), 'secret')
  await user.click(screen.getByRole('button', { name: 'Entrar' }))
  return { notify: ui.notify, onError, onSuccess }
}

describe('SignInForm: notifySuccess', () => {
  test('by default, success notifies authFeedback.signIn.success and calls onSuccess', async () => {
    const { notify, onSuccess } = await signIn()

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1))
    expect(notify).toHaveBeenCalledTimes(1)
    expect(notify).toHaveBeenCalledWith(authFeedback.signIn.success)
  })

  test('with notifySuccess={false}, success calls onSuccess and never notifies', async () => {
    const { notify, onSuccess } = await signIn({ notifySuccess: false })

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1))
    expect(notify).not.toHaveBeenCalledWith(authFeedback.signIn.success)
    expect(notify).not.toHaveBeenCalled()
  })

  test('with notifySuccess={false}, a failure still notifies it and calls onError', async () => {
    const { notify, onError, onSuccess } = await signIn({
      client: fakeAuthClient(WRONG_PASSWORD),
      notifySuccess: false,
    })

    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
    expect(notify).toHaveBeenCalledTimes(1)
    expect(notify).toHaveBeenCalledWith(authFeedback.signIn.failure('E-mail ou senha incorretos.'))
    expect(onSuccess).not.toHaveBeenCalled()
  })
})
