import { afterEach, beforeEach, describe, expect, type Mock, spyOn, test } from 'bun:test'
import type { AuthClientResponse } from '@tc96/auth-actions'
import { act, renderHook } from '@testing-library/react'
import { useResetPasswordForm } from '../src/use-reset-password-form'
import { fakeAuthClient } from './fake-auth-client'

let assign: Mock<Location['assign']>

beforeEach(() => {
  assign = spyOn(window.location, 'assign').mockImplementation(() => {})
})

afterEach(() => {
  assign.mockRestore()
})

const USED_TOKEN = { error: { code: 'INVALID_TOKEN', message: 'Invalid token', status: 400 } }

/** Renders the hook with `token`, fills the new password, and submits. */
const submit = async (client: ReturnType<typeof fakeAuthClient>, token = 'tok-123') => {
  const calls: string[] = []
  const errors: unknown[] = []
  const { result } = renderHook(() =>
    useResetPasswordForm({
      client,
      token,
      onSuccess: () => calls.push('onSuccess'),
      onError: (failure) => {
        calls.push('onError')
        errors.push(failure)
      },
    }),
  )
  await act(async () => {
    result.current.setFieldValue('password', 'new password')
    await result.current.handleSubmit()
  })
  return { calls, errors, result }
}

describe('useResetPasswordForm', () => {
  test('starts empty', () => {
    const { result } = renderHook(() => useResetPasswordForm({ client: fakeAuthClient(), token: 't' }))
    expect(result.current.state.values).toEqual({ password: '' })
  })

  test('the submit calls resetPassword through the action with the token and then onSuccess', async () => {
    const client = fakeAuthClient()
    const { calls, errors } = await submit(client)

    expect(client.resetPassword).toHaveBeenCalledTimes(1)
    expect(client.resetPassword).toHaveBeenCalledWith({ newPassword: 'new password', token: 'tok-123' })
    expect(calls).toEqual(['onSuccess'])
    expect(errors).toEqual([])
  })

  test('an expired or used token calls onError with INVALID_TOKEN and its pt-BR message, never onSuccess', async () => {
    const { calls, errors } = await submit(fakeAuthClient(USED_TOKEN))

    expect(calls).toEqual(['onError'])
    expect(errors).toEqual([
      { ok: false, code: 'INVALID_TOKEN', message: 'Este link é inválido ou expirou. Peça um novo.' },
    ])
  })

  test('a password the server refuses calls onError with its pt-BR message', async () => {
    const { calls, errors } = await submit(fakeAuthClient({ error: { code: 'PASSWORD_TOO_LONG' } }))

    expect(calls).toEqual(['onError'])
    expect(errors).toEqual([
      { ok: false, code: 'PASSWORD_TOO_LONG', message: 'A senha pode ter no máximo 128 caracteres.' },
    ])
  })

  test('a new token from the page reaches the next submit', async () => {
    const client = fakeAuthClient()
    const { result, rerender } = renderHook(({ token }) => useResetPasswordForm({ client, token }), {
      initialProps: { token: 'first' },
    })
    rerender({ token: 'second' })
    await act(async () => {
      result.current.setFieldValue('password', '12345678')
      await result.current.handleSubmit()
    })

    expect(client.resetPassword).toHaveBeenCalledWith({ newPassword: '12345678', token: 'second' })
  })

  test('is submitting while the action runs, and stops when it settles', async () => {
    const client = fakeAuthClient()
    let settle: (response: AuthClientResponse) => void = () => {}
    client.resetPassword.mockImplementation(() => new Promise((resolve) => (settle = resolve)))
    const { result } = renderHook(() => useResetPasswordForm({ client, token: 't' }))

    let submitted: Promise<void> = Promise.resolve()
    await act(async () => {
      result.current.setFieldValue('password', '12345678')
      submitted = result.current.handleSubmit()
    })
    expect(result.current.state.isSubmitting).toBe(true)

    await act(async () => {
      settle({ error: null })
      await submitted
    })
    expect(result.current.state.isSubmitting).toBe(false)
  })

  test('does not navigate: only the callbacks run', async () => {
    await submit(fakeAuthClient())
    await submit(fakeAuthClient(USED_TOKEN))

    expect(assign).not.toHaveBeenCalled()
  })
})
