import { afterEach, beforeEach, describe, expect, type Mock, spyOn, test } from 'bun:test'
import { act, renderHook } from '@testing-library/react'
import { useSignUpForm } from '../src/use-sign-up-form'
import { fakeAuthClient } from './fake-auth-client'

let assign: Mock<Location['assign']>

beforeEach(() => {
  assign = spyOn(window.location, 'assign').mockImplementation(() => {})
})

afterEach(() => {
  assign.mockRestore()
})

const TAKEN = { code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL', message: 'User already exists. Use another email.' }

/** Sign-up answered without a session: Better Auth's `token: null` under `requireEmailVerification`. */
const NO_SESSION = { data: { token: null }, error: null }

/** Renders the hook, fills the three fields as typed, and submits. */
const submit = async (
  client: ReturnType<typeof fakeAuthClient>,
  { withVerification = true, callbackURL }: { withVerification?: boolean; callbackURL?: string } = {},
) => {
  const calls: string[] = []
  const errors: unknown[] = []
  const { result } = renderHook(() =>
    useSignUpForm({
      client,
      callbackURL,
      onSuccess: () => calls.push('onSuccess'),
      onError: (failure) => {
        calls.push('onError')
        errors.push(failure)
      },
      ...(withVerification ? { onVerificationRequired: () => calls.push('onVerificationRequired') } : {}),
    }),
  )
  await act(async () => {
    result.current.setFieldValue('name', ' Ana ')
    result.current.setFieldValue('email', ' ana@example.com ')
    result.current.setFieldValue('password', '12345678')
    await result.current.handleSubmit()
  })
  return { calls, errors, result }
}

describe('useSignUpForm', () => {
  test('starts empty', () => {
    const { result } = renderHook(() => useSignUpForm({ client: fakeAuthClient() }))
    expect(result.current.state.values).toEqual({ name: '', email: '', password: '' })
  })

  test('the submit calls signUp.email through the action (name and email trimmed) and then onSuccess', async () => {
    const client = fakeAuthClient()
    const { calls, errors, result } = await submit(client)

    expect(client.signUp.email).toHaveBeenCalledTimes(1)
    // No callbackURL given: none is sent.
    expect(client.signUp.email).toHaveBeenCalledWith({ name: 'Ana', email: 'ana@example.com', password: '12345678' })
    expect(calls).toEqual(['onSuccess'])
    expect(errors).toEqual([])
    expect(result.current.getFieldMeta('email')?.errorMap.onSubmit).toBeUndefined()
  })

  test('a taken email lands on the email field (errorMap.onSubmit) and calls onError', async () => {
    const { calls, errors, result } = await submit(fakeAuthClient({ error: TAKEN }))
    const message = 'Este e-mail já está cadastrado. Tente entrar.'

    expect(calls).toEqual(['onError'])
    expect(errors).toEqual([{ ok: false, code: TAKEN.code, message, field: 'email' }])
    expect(result.current.getFieldMeta('email')?.errorMap.onSubmit).toBe(message)
    expect(result.current.getFieldMeta('email')?.errors).toEqual([message])
    expect(result.current.getFieldMeta('name')?.errorMap.onSubmit).toBeUndefined()
  })

  test('another failure calls onError and leaves the fields without a submit error', async () => {
    const { calls, errors, result } = await submit(fakeAuthClient({ error: { code: 'PASSWORD_TOO_SHORT' } }))

    expect(calls).toEqual(['onError'])
    expect(errors).toEqual([
      { ok: false, code: 'PASSWORD_TOO_SHORT', message: 'A senha precisa ter ao menos 8 caracteres.' },
    ])
    expect(result.current.getFieldMeta('email')?.errorMap.onSubmit).toBeUndefined()
  })

  test('does not navigate: only the callbacks run', async () => {
    await submit(fakeAuthClient())
    await submit(fakeAuthClient({ error: TAKEN }))
    await submit(fakeAuthClient(undefined, undefined, NO_SESSION))

    expect(assign).not.toHaveBeenCalled()
  })

  test('without a session (verification required) calls onVerificationRequired, never onSuccess', async () => {
    const { calls, errors } = await submit(fakeAuthClient(undefined, undefined, NO_SESSION))

    expect(calls).toEqual(['onVerificationRequired'])
    expect(errors).toEqual([])
  })

  test('with a session token calls onSuccess, never onVerificationRequired', async () => {
    const { calls } = await submit(fakeAuthClient(undefined, undefined, { data: { token: 't' }, error: null }))

    expect(calls).toEqual(['onSuccess'])
  })

  test('verification required without onVerificationRequired still never calls onSuccess', async () => {
    const { calls } = await submit(fakeAuthClient(undefined, undefined, NO_SESSION), { withVerification: false })

    expect(calls).toEqual([])
  })

  test('no connection (the client call rejects) calls only onError, with the network message', async () => {
    const client = fakeAuthClient()
    client.signUp.email.mockImplementation(() => Promise.reject(new TypeError('fetch failed')))
    const { calls, errors } = await submit(client)

    expect(calls).toEqual(['onError'])
    expect(errors).toEqual([{ ok: false, message: 'Sem conexão com o servidor. Tente de novo.' }])
  })

  test('a malformed success body (no token) calls only onError, never onSuccess', async () => {
    const { calls, errors } = await submit(fakeAuthClient(undefined, undefined, { data: null, error: null }))

    expect(calls).toEqual(['onError'])
    expect(errors).toEqual([{ ok: false, message: 'Não foi possível criar a conta.' }])
  })

  test('passes callbackURL to the action', async () => {
    const client = fakeAuthClient()
    await submit(client, { callbackURL: 'http://localhost:4000/' })

    expect(client.signUp.email).toHaveBeenCalledWith({
      name: 'Ana',
      email: 'ana@example.com',
      password: '12345678',
      callbackURL: 'http://localhost:4000/',
    })
  })

  test('is submitting while the action runs, and stops when it settles', async () => {
    const client = fakeAuthClient()
    let settle: (response: { data: { token: null }; error: null }) => void = () => {}
    client.signUp.email.mockImplementation(() => new Promise((resolve) => (settle = resolve)))
    const calls: string[] = []
    const { result } = renderHook(() =>
      useSignUpForm({ client, onVerificationRequired: () => calls.push('onVerificationRequired') }),
    )

    let submitted: Promise<void> = Promise.resolve()
    await act(async () => {
      result.current.setFieldValue('name', 'Ana')
      result.current.setFieldValue('email', 'ana@example.com')
      result.current.setFieldValue('password', '12345678')
      submitted = result.current.handleSubmit()
    })
    expect(result.current.state.isSubmitting).toBe(true)

    await act(async () => {
      settle(NO_SESSION)
      await submitted
    })
    expect(result.current.state.isSubmitting).toBe(false)
    expect(calls).toEqual(['onVerificationRequired'])
  })
})
