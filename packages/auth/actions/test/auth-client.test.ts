import { describe, expect, expectTypeOf, test } from 'bun:test'
import { createAuthClient } from 'better-auth/client'
import type { AuthClient, AuthResult, SignUpResult } from '../src/auth-client'
import { requestPasswordReset } from '../src/request-password-reset'
import { resetPassword } from '../src/reset-password'
import { signInWithEmail } from '../src/sign-in-with-email'
import { signOut } from '../src/sign-out'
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

  test('SignUpResult is a success that says whether verification is required, or the failure of AuthResult', () => {
    expectTypeOf<{ ok: true; verificationRequired: true }>().toExtend<SignUpResult>()
    expectTypeOf<{ ok: false; code: string; message: string; field: 'email' }>().toExtend<SignUpResult>()
    expectTypeOf<{ ok: true }>().not.toExtend<SignUpResult>()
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

  // The two bodies Better Auth 1.7.14's POST /sign-up/email answers on success (`api/routes/sign-up.ts`): the session's
  // token, or `token: null` when `requireEmailVerification` (or `autoSignIn: false`) keeps it from opening a session.
  const USER = { id: '1', email: 'ana@example.com', name: 'Ana', emailVerified: false }
  const SIGN_UP = { name: 'Ana', email: 'ana@example.com', password: '12345678' }

  test('a sign-up that opens a session (a token) resolves with verificationRequired: false', async () => {
    const client = betterAuthClient(() => Response.json({ token: 'session-token', user: USER }))

    expect(await signUpWithEmail(client, SIGN_UP)).toStrictEqual({ ok: true, verificationRequired: false })
  })

  test('a sign-up answered with token: null resolves with verificationRequired: true, and sends callbackURL', async () => {
    const requests: Request[] = []
    const client = betterAuthClient((request) => {
      requests.push(request)
      return Response.json({ token: null, user: USER })
    })

    expect(await signUpWithEmail(client, SIGN_UP, { callbackURL: 'http://localhost:4000/' })).toStrictEqual({
      ok: true,
      verificationRequired: true,
    })
    expect(requests[0]?.url).toBe(`${API}/api/auth/sign-up/email`)
    expect(await requests[0]?.json()).toMatchObject({ ...SIGN_UP, callbackURL: 'http://localhost:4000/' })
  })

  test('requestPasswordReset calls POST /request-password-reset with the email and redirectTo', async () => {
    const requests: Request[] = []
    const client = betterAuthClient((request) => {
      requests.push(request)
      return Response.json({ status: true, message: 'If this email exists in our system, check your email' })
    })

    expect(
      await requestPasswordReset(
        client,
        { email: ' ana@example.com ' },
        { redirectTo: 'http://localhost:3000/reset-password' },
      ),
    ).toEqual({ ok: true })
    expect(requests[0]?.method).toBe('POST')
    expect(requests[0]?.url).toBe(`${API}/api/auth/request-password-reset`)
    expect(await requests[0]?.json()).toEqual({
      email: 'ana@example.com',
      redirectTo: 'http://localhost:3000/reset-password',
    })
  })

  test('the rate limiter on a real client (429, no code) resolves with the pt-BR message', async () => {
    const client = betterAuthClient(
      () =>
        new Response(JSON.stringify({ message: 'Too many requests. Please try again later.' }), {
          status: 429,
          statusText: 'Too Many Requests',
          headers: { 'content-type': 'application/json' },
        }),
    )

    expect(
      await requestPasswordReset(client, { email: 'ana@example.com' }, { redirectTo: 'http://localhost:3000/r' }),
    ).toStrictEqual({ ok: false, message: 'Muitas tentativas seguidas. Aguarde alguns instantes e tente de novo.' })
  })

  test('resetPassword calls POST /reset-password, and a used token resolves with INVALID_TOKEN in pt-BR', async () => {
    const requests: Request[] = []
    const client = betterAuthClient((request) => {
      requests.push(request)
      return Response.json(
        { code: 'INVALID_TOKEN', message: 'Invalid token' },
        { status: 400, statusText: 'Bad Request' },
      )
    })

    expect(await resetPassword(client, { token: 'used-token', password: '12345678' })).toStrictEqual({
      ok: false,
      code: 'INVALID_TOKEN',
      message: 'Este link é inválido ou expirou. Peça um novo.',
    })
    expect(requests[0]?.url).toBe(`${API}/api/auth/reset-password`)
    expect(await requests[0]?.json()).toEqual({ newPassword: '12345678', token: 'used-token' })
  })
})

describe('the actions on a real Better Auth client whose fetch fails', () => {
  // better-fetch rejects when `fetch` itself rejects (no network, the api down, CORS refused): every action resolves to
  // the network message instead, so a form always reaches one of its callbacks.
  const NETWORK = { ok: false as const, message: 'Sem conexão com o servidor. Tente de novo.' }
  const offline = () =>
    createAuthClient({
      baseURL: API,
      fetchOptions: {
        customFetchImpl: async () => {
          throw new TypeError('fetch failed')
        },
      },
    })

  test('signInWithEmail resolves to the network message', async () => {
    expect(await signInWithEmail(offline(), { email: 'ana@example.com', password: '12345678' })).toStrictEqual(NETWORK)
  })

  test('signUpWithEmail resolves to the network message', async () => {
    expect(
      await signUpWithEmail(offline(), { name: 'Ana', email: 'ana@example.com', password: '12345678' }),
    ).toStrictEqual(NETWORK)
  })

  test('requestPasswordReset resolves to the network message', async () => {
    expect(
      await requestPasswordReset(offline(), { email: 'ana@example.com' }, { redirectTo: 'http://localhost:3000/r' }),
    ).toStrictEqual(NETWORK)
  })

  test('resetPassword resolves to the network message', async () => {
    expect(await resetPassword(offline(), { token: 't', password: '12345678' })).toStrictEqual(NETWORK)
  })

  test('signOut resolves to the network message', async () => {
    expect(await signOut(offline())).toStrictEqual(NETWORK)
  })
})

describe('signUpWithEmail on a real Better Auth client: a malformed success fails closed', () => {
  test.each([
    ['an empty body', () => new Response('', { status: 200 })],
    ['a null body', () => Response.json(null)],
    ['a body without a token', () => Response.json({ user: { id: '1' } })],
  ])('%s resolves to ok: false with the fallback, never a session', async (_name, answer) => {
    const client = betterAuthClient(answer)

    expect(
      await signUpWithEmail(client, { name: 'Ana', email: 'ana@example.com', password: '12345678' }),
    ).toStrictEqual({ ok: false, message: 'Não foi possível criar a conta.' })
  })
})
