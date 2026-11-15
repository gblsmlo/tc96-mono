import { describe, expect, mock, test } from 'bun:test'
import { authFeedback } from '@tc96/auth-actions'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AuthFormsProvider } from '../src/auth-forms-provider'
import { SignUpForm } from '../src/sign-up-form'
import { fakeAuthClient, fakeUi } from './fake-auth-forms-ui'

const SERVER_DOWN = { error: { message: 'Server down' } }

/** Renders `SignUpForm` with `notifySuccess` as given (left out when `undefined`), submits it, returns the doubles. */
const signUp = async ({
  notifySuccess,
  client = fakeAuthClient(),
}: { notifySuccess?: boolean; client?: ReturnType<typeof fakeAuthClient> } = {}) => {
  const ui = fakeUi()
  const onSuccess = mock(() => {})
  const onError = mock((_result: unknown) => {})
  render(
    <AuthFormsProvider ui={ui}>
      <SignUpForm
        client={client}
        onError={onError}
        onSuccess={onSuccess}
        {...(notifySuccess === undefined ? {} : { notifySuccess })}
      />
    </AuthFormsProvider>,
  )
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Nome'), 'Ana')
  await user.type(screen.getByLabelText('Email'), 'ana@example.com')
  await user.type(screen.getByLabelText('Senha'), '12345678')
  await user.click(screen.getByRole('button', { name: 'Criar conta' }))
  return { notify: ui.notify, onError, onSuccess }
}

describe('SignUpForm: notifySuccess', () => {
  test('by default, success notifies authFeedback.signUp.success and calls onSuccess', async () => {
    const { notify, onSuccess } = await signUp()

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1))
    expect(notify).toHaveBeenCalledTimes(1)
    expect(notify).toHaveBeenCalledWith(authFeedback.signUp.success)
  })

  test('with notifySuccess={false}, success calls onSuccess and never notifies', async () => {
    const { notify, onSuccess } = await signUp({ notifySuccess: false })

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1))
    expect(notify).not.toHaveBeenCalledWith(authFeedback.signUp.success)
    expect(notify).not.toHaveBeenCalled()
  })

  test('with notifySuccess={false}, a failure still notifies it and calls onError', async () => {
    const { notify, onError, onSuccess } = await signUp({ client: fakeAuthClient(SERVER_DOWN), notifySuccess: false })

    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
    expect(notify).toHaveBeenCalledTimes(1)
    expect(notify).toHaveBeenCalledWith(authFeedback.signUp.failure('Server down'))
    expect(onSuccess).not.toHaveBeenCalled()
  })
})
