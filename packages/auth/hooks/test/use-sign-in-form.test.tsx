import { afterEach, beforeEach, describe, expect, type Mock, spyOn, test } from 'bun:test'
import { act, renderHook } from '@testing-library/react'
import { useSignInForm } from '../src/use-sign-in-form'
import { fakeAuthClient } from './fake-auth-client'

let assign: Mock<Location['assign']>

beforeEach(() => {
  assign = spyOn(window.location, 'assign').mockImplementation(() => {})
})

afterEach(() => {
  assign.mockRestore()
})

/** Renders the hook, fills email and password as typed, and submits. */
const submit = async (
  client: ReturnType<typeof fakeAuthClient>,
  values = { email: ' ana@example.com ', password: 'secret' },
) => {
  const calls: string[] = []
  const errors: unknown[] = []
  const { result } = renderHook(() =>
    useSignInForm({
      client,
      onSuccess: () => calls.push('onSuccess'),
      onError: (failure) => {
        calls.push('onError')
        errors.push(failure)
      },
    }),
  )
  await act(async () => {
    result.current.setFieldValue('email', values.email)
    result.current.setFieldValue('password', values.password)
    await result.current.handleSubmit()
  })
  return { calls, errors, result }
}

describe('useSignInForm', () => {
  test('starts empty', () => {
    const { result } = renderHook(() => useSignInForm({ client: fakeAuthClient() }))
    expect(result.current.state.values).toEqual({ email: '', password: '' })
  })

  test('the submit calls signIn.email through the action (email trimmed) and then onSuccess', async () => {
    const client = fakeAuthClient()
    const { calls, errors } = await submit(client)

    expect(client.signIn.email).toHaveBeenCalledTimes(1)
    expect(client.signIn.email).toHaveBeenCalledWith({ email: 'ana@example.com', password: 'secret' })
    expect(calls).toEqual(['onSuccess'])
    expect(errors).toEqual([])
  })

  test('a failure calls onError with the AuthResult, never onSuccess', async () => {
    const client = fakeAuthClient({
      error: { code: 'INVALID_EMAIL_OR_PASSWORD', message: 'Invalid email or password' },
    })
    const { calls, errors } = await submit(client)

    expect(calls).toEqual(['onError'])
    expect(errors).toEqual([{ ok: false, code: 'INVALID_EMAIL_OR_PASSWORD', message: 'E-mail ou senha incorretos.' }])
  })

  test('does not navigate: only the callbacks run', async () => {
    await submit(fakeAuthClient())
    await submit(fakeAuthClient({ error: { code: 'INVALID_EMAIL_OR_PASSWORD' } }))

    expect(assign).not.toHaveBeenCalled()
  })

  test('without callbacks the submit still resolves', async () => {
    const client = fakeAuthClient({ error: { code: 'INVALID_EMAIL_OR_PASSWORD' } })
    const { result } = renderHook(() => useSignInForm({ client }))
    await act(async () => {
      result.current.setFieldValue('email', 'ana@example.com')
      result.current.setFieldValue('password', 'secret')
      await result.current.handleSubmit()
    })
    expect(client.signIn.email).toHaveBeenCalledTimes(1)
  })
})
