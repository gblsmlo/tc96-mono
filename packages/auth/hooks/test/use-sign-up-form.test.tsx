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

/** Renders the hook, fills the three fields as typed, and submits. */
const submit = async (client: ReturnType<typeof fakeAuthClient>) => {
  const calls: string[] = []
  const errors: unknown[] = []
  const { result } = renderHook(() =>
    useSignUpForm({
      client,
      onSuccess: () => calls.push('onSuccess'),
      onError: (failure) => {
        calls.push('onError')
        errors.push(failure)
      },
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

    expect(assign).not.toHaveBeenCalled()
  })
})
