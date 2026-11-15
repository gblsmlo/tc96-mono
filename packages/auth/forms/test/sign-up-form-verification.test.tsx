import { describe, expect, mock, test } from 'bun:test'
import { type AuthFeedbackToast, authFeedback } from '@tc96/auth-actions'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AuthFormsProvider } from '../src/auth-forms-provider'
import { SignUpForm } from '../src/sign-up-form'
import { fakeAuthClient, fakeUi } from './fake-auth-forms-ui'

/** Sign-up answered without a session: Better Auth's `token: null` under `requireEmailVerification`. */
const NO_SESSION = { data: { token: null }, error: null }
const WITH_SESSION = { data: { token: 'session-token' }, error: null }

/** Renders `SignUpForm` with the props given, fills it and submits; returns the doubles. */
const signUp = async ({
  client = fakeAuthClient(),
  notifySuccess,
  withVerification = true,
  callbackURL,
}: {
  client?: ReturnType<typeof fakeAuthClient>
  notifySuccess?: boolean
  withVerification?: boolean
  callbackURL?: string
} = {}) => {
  const order: string[] = []
  const notify = mock((toast: AuthFeedbackToast) => {
    order.push(`notify:${toast.title}`)
  })
  const ui = fakeUi({ notify })
  const onSuccess = mock(() => {
    order.push('onSuccess')
  })
  const onVerificationRequired = mock(() => {
    order.push('onVerificationRequired')
  })
  const onError = mock((_result: unknown) => {})
  render(
    <AuthFormsProvider ui={ui}>
      <SignUpForm
        callbackURL={callbackURL}
        client={client}
        onError={onError}
        onSuccess={onSuccess}
        {...(withVerification ? { onVerificationRequired } : {})}
        {...(notifySuccess === undefined ? {} : { notifySuccess })}
      />
    </AuthFormsProvider>,
  )
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Nome'), 'Ana')
  await user.type(screen.getByLabelText('Email'), 'ana@example.com')
  await user.type(screen.getByLabelText('Senha'), '12345678')
  await user.click(screen.getByRole('button', { name: 'Criar conta' }))
  return { client, notify, onError, onSuccess, onVerificationRequired, order }
}

describe('SignUpForm: email verification', () => {
  test('without a session, notifies verificationRequired and calls onVerificationRequired, never onSuccess', async () => {
    const { notify, onError, onSuccess, onVerificationRequired, order } = await signUp({
      client: fakeAuthClient(undefined, NO_SESSION),
    })

    await waitFor(() => expect(onVerificationRequired).toHaveBeenCalledTimes(1))
    expect(notify).toHaveBeenCalledTimes(1)
    expect(notify).toHaveBeenCalledWith(authFeedback.signUp.verificationRequired)
    expect(order).toEqual(['notify:Confirme seu e-mail', 'onVerificationRequired'])
    expect(onSuccess).not.toHaveBeenCalled()
    expect(onError).not.toHaveBeenCalled()
  })

  test('with a session, notifies success and calls onSuccess, never onVerificationRequired', async () => {
    const { notify, onSuccess, onVerificationRequired } = await signUp({
      client: fakeAuthClient(undefined, WITH_SESSION),
    })

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1))
    expect(notify).toHaveBeenCalledWith(authFeedback.signUp.success)
    expect(onVerificationRequired).not.toHaveBeenCalled()
  })

  test('notifySuccess={false} keeps the verification toast: that branch never navigates', async () => {
    const { notify, onSuccess, onVerificationRequired } = await signUp({
      client: fakeAuthClient(undefined, NO_SESSION),
      notifySuccess: false,
    })

    await waitFor(() => expect(onVerificationRequired).toHaveBeenCalledTimes(1))
    expect(notify).toHaveBeenCalledWith(authFeedback.signUp.verificationRequired)
    expect(onSuccess).not.toHaveBeenCalled()
  })

  test('without onVerificationRequired, a sign-up that needs verification still never calls onSuccess', async () => {
    const { client, notify, onSuccess } = await signUp({
      client: fakeAuthClient(undefined, NO_SESSION),
      withVerification: false,
    })

    await waitFor(() => expect(notify).toHaveBeenCalledWith(authFeedback.signUp.verificationRequired))
    expect(client.signUp.email).toHaveBeenCalledTimes(1)
    expect(onSuccess).not.toHaveBeenCalled()
  })

  test('a failure calls only onError, never onVerificationRequired', async () => {
    const { onError, onSuccess, onVerificationRequired } = await signUp({
      client: fakeAuthClient({ error: { message: 'Server down' } }),
    })

    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
    expect(onVerificationRequired).not.toHaveBeenCalled()
    expect(onSuccess).not.toHaveBeenCalled()
  })

  test('no connection calls only onError, with the network failure toast', async () => {
    const client = fakeAuthClient()
    client.signUp.email.mockImplementation(() => Promise.reject(new TypeError('fetch failed')))
    const { notify, onError, onSuccess, onVerificationRequired } = await signUp({ client })

    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
    expect(notify).toHaveBeenCalledWith(authFeedback.signUp.failure('Sem conexão com o servidor. Tente de novo.'))
    expect(onVerificationRequired).not.toHaveBeenCalled()
    expect(onSuccess).not.toHaveBeenCalled()
  })

  test('a success body with no token fails closed: only onError, never onSuccess', async () => {
    const { onError, onSuccess, onVerificationRequired } = await signUp({
      client: fakeAuthClient(undefined, { data: null, error: null }),
    })

    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
    expect(onError).toHaveBeenCalledWith({ ok: false, message: 'Não foi possível criar a conta.' })
    expect(onVerificationRequired).not.toHaveBeenCalled()
    expect(onSuccess).not.toHaveBeenCalled()
  })

  test('passes callbackURL to the client', async () => {
    const { client, onSuccess } = await signUp({ callbackURL: 'http://localhost:4000/' })

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1))
    expect(client.signUp.email).toHaveBeenCalledWith({
      name: 'Ana',
      email: 'ana@example.com',
      password: '12345678',
      callbackURL: 'http://localhost:4000/',
    })
  })
})
