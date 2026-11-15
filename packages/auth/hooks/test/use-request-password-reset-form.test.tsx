import { afterEach, beforeEach, describe, expect, type Mock, spyOn, test } from 'bun:test'
import type { AuthClientResponse } from '@tc96/auth-actions'
import { act, renderHook } from '@testing-library/react'
import { useRequestPasswordResetForm } from '../src/use-request-password-reset-form'
import { fakeAuthClient } from './fake-auth-client'

let assign: Mock<Location['assign']>

beforeEach(() => {
  assign = spyOn(window.location, 'assign').mockImplementation(() => {})
})

afterEach(() => {
  assign.mockRestore()
})

const RESET_PAGE = 'http://localhost:3000/reset-password'

/** Renders the hook, fills the email as typed, and submits. */
const submit = async (client: ReturnType<typeof fakeAuthClient>) => {
  const calls: string[] = []
  const errors: unknown[] = []
  const { result } = renderHook(() =>
    useRequestPasswordResetForm({
      client,
      redirectTo: RESET_PAGE,
      onSuccess: () => calls.push('onSuccess'),
      onError: (failure) => {
        calls.push('onError')
        errors.push(failure)
      },
    }),
  )
  await act(async () => {
    result.current.setFieldValue('email', ' ana@example.com ')
    await result.current.handleSubmit()
  })
  return { calls, errors, result }
}

describe('useRequestPasswordResetForm', () => {
  test('starts empty', () => {
    const { result } = renderHook(() =>
      useRequestPasswordResetForm({ client: fakeAuthClient(), redirectTo: RESET_PAGE }),
    )
    expect(result.current.state.values).toEqual({ email: '' })
  })

  test('the submit calls requestPasswordReset through the action (email trimmed, redirectTo) and then onSuccess', async () => {
    const client = fakeAuthClient()
    const { calls, errors } = await submit(client)

    expect(client.requestPasswordReset).toHaveBeenCalledTimes(1)
    expect(client.requestPasswordReset).toHaveBeenCalledWith({ email: 'ana@example.com', redirectTo: RESET_PAGE })
    expect(calls).toEqual(['onSuccess'])
    expect(errors).toEqual([])
  })

  test('the rate limiter calls onError with its pt-BR message, never onSuccess', async () => {
    const { calls, errors } = await submit(fakeAuthClient({ error: { message: 'Too many requests', status: 429 } }))

    expect(calls).toEqual(['onError'])
    expect(errors).toEqual([
      { ok: false, message: 'Muitas tentativas seguidas. Aguarde alguns instantes e tente de novo.' },
    ])
  })

  test('a server without a reset sender calls onError with its pt-BR message', async () => {
    const { calls, errors } = await submit(fakeAuthClient({ error: { code: 'RESET_PASSWORD_DISABLED' } }))

    expect(calls).toEqual(['onError'])
    expect(errors).toEqual([
      {
        ok: false,
        code: 'RESET_PASSWORD_DISABLED',
        message: 'A redefinição de senha não está disponível no momento.',
      },
    ])
  })

  test('is submitting while the action runs, and stops when it settles', async () => {
    const client = fakeAuthClient()
    let settle: (response: AuthClientResponse) => void = () => {}
    client.requestPasswordReset.mockImplementation(() => new Promise((resolve) => (settle = resolve)))
    const { result } = renderHook(() => useRequestPasswordResetForm({ client, redirectTo: RESET_PAGE }))

    let submitted: Promise<void> = Promise.resolve()
    await act(async () => {
      result.current.setFieldValue('email', 'ana@example.com')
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
    await submit(fakeAuthClient({ error: { status: 429 } }))

    expect(assign).not.toHaveBeenCalled()
  })
})
