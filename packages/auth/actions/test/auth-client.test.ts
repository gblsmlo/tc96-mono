import { describe, expect, expectTypeOf, test } from 'bun:test'
import { createAuthClient } from 'better-auth/client'
import type { AuthClient, AuthResult } from '../src/auth-client'
import { signInWithEmail } from '../src/sign-in-with-email'
import { signUpWithEmail } from '../src/sign-up-with-email'

const API = 'http://api.internal:3001'

/** Better Auth's own client, its HTTP answered by `answer` instead of the network. */
const betterAuthClient = (answer: (request: Request) => Response) =>
  createAuthClient({
    baseURL: API,
    fetchOptions: {
      customFetchImpl: async (input, init) => answer(new Request(input, init)),
    },
  })

describe('AuthClient', () => {
  // tsc --noEmit (the typecheck step) is what checks these; at runtime expectTypeOf is a no-op.
  test('is satisfied by the client of better-auth/client', () => {
    expectTypeOf(createAuthClient({ baseURL: API })).toExtend<AuthClient>()
    expectTypeOf(betterAuthClient(() => Response.json({}))).toExtend<AuthClient>()
  })

  test('AuthResult is either ok or a failure with a message, an optional code and an optional email field', () => {
    expectTypeOf<{ ok: true }>().toExtend<AuthResult>()
    expectTypeOf<{ ok: false; message: string }>().toExtend<AuthResult>()
    expectTypeOf<{ ok: false; code: string; message: string; field: 'email' }>().toExtend<AuthResult>()
    expectTypeOf<{ ok: false }>().not.toExtend<AuthResult>()
    expectTypeOf<{ ok: false; message: string; field: 'name' }>().not.toExtend<AuthResult>()
  })

  test('the actions run on a real Better Auth client: its error body becomes the AuthResult', async () => {
    const requests: Request[] = []
    const client = betterAuthClient((request) => {
      requests.push(request)
      return Response.json(
        { code: 'INVALID_EMAIL_OR_PASSWORD', message: 'Invalid email or password' },
        { status: 401, statusText: 'Unauthorized' },
      )
    })

    const result = await signInWithEmail(client, { email: ' ana@example.com ', password: 'wrong' })

    expect(result).toStrictEqual({
      ok: false,
      code: 'INVALID_EMAIL_OR_PASSWORD',
      message: 'E-mail ou senha incorretos.',
    })
    expect(requests).toHaveLength(1)
    expect(requests[0]?.method).toBe('POST')
    expect(requests[0]?.url).toBe(`${API}/api/auth/sign-in/email`)
    expect(await requests[0]?.json()).toMatchObject({ email: 'ana@example.com', password: 'wrong' })
  })

  test('a taken email on a real Better Auth client resolves with field: email', async () => {
    const client = betterAuthClient(() =>
      Response.json(
        { code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL', message: 'User already exists. Use another email.' },
        { status: 422, statusText: 'Unprocessable Entity' },
      ),
    )

    expect(
      await signUpWithEmail(client, { name: 'Ana', email: 'ana@example.com', password: '12345678' }),
    ).toStrictEqual({
      ok: false,
      code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL',
      message: 'Este e-mail já está cadastrado. Tente entrar.',
      field: 'email',
    })
  })

  test('a successful call on a real Better Auth client resolves to ok', async () => {
    const client = betterAuthClient(() =>
      Response.json({ redirect: false, token: 't', user: { id: '1', email: 'ana@example.com', name: 'Ana' } }),
    )

    expect(await signInWithEmail(client, { email: 'ana@example.com', password: '12345678' })).toEqual({ ok: true })
  })
})
