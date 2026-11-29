import { describe, expect, test } from 'bun:test'

import { ResendConfigurationError, ResendError, createOptionalResendClient, createResendClient } from '../src'

const message = {
  from: 'Example <nao-responda@example.com>',
  to: 'ada@example.test',
  subject: 'Assunto',
  html: '<p>corpo</p>',
  text: 'corpo',
}

type Call = { url: string; init: RequestInit }

const urlOf = (input: string | URL | Request) =>
  typeof input === 'string' ? input : 'url' in input ? input.url : input.href

const fakeFetch = (answer: () => Response | Promise<Response>) => {
  const calls: Call[] = []
  const fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: urlOf(input), init: init ?? {} })
    return answer()
  }) as typeof globalThis.fetch
  return { calls, fetch }
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const rejection = async (promise: Promise<unknown>): Promise<unknown> => {
  try {
    await promise
  } catch (error) {
    return error
  }
  throw new Error('expected a rejection')
}

describe('createResendClient', () => {
  test('posts one message to the default base url and returns its id', async () => {
    const fake = fakeFetch(() => json(200, { id: 'email-1' }))
    const client = createResendClient({ apiKey: 're_key', fetch: fake.fetch })

    expect(await client.send(message)).toEqual({ id: 'email-1' })

    expect(fake.calls).toHaveLength(1)
    const [call] = fake.calls
    expect(call?.url).toBe('https://api.resend.com/emails')
    expect(call?.init.method).toBe('POST')
    expect(JSON.parse(call?.init.body as string)).toEqual({
      from: message.from,
      to: [message.to],
      subject: message.subject,
      html: message.html,
      text: message.text,
    })
    expect(call?.init.signal).toBeInstanceOf(AbortSignal)
  })

  test('sends the key as a bearer token with a JSON content type', async () => {
    const fake = fakeFetch(() => json(200, { id: 'email-1' }))
    await createResendClient({ apiKey: 're_key', fetch: fake.fetch }).send(message)

    const headers = new Headers(fake.calls[0]?.init.headers)
    expect(headers.get('authorization')).toBe('Bearer re_key')
    expect(headers.get('content-type')).toBe('application/json')
  })

  test('uses the given base url, with or without a trailing slash', async () => {
    const fake = fakeFetch(() => json(200, { id: 'email-1' }))
    await createResendClient({ apiKey: 're_key', baseUrl: 'http://127.0.0.1:3203/', fetch: fake.fetch }).send(message)
    await createResendClient({ apiKey: 're_key', baseUrl: 'http://127.0.0.1:3203', fetch: fake.fetch }).send(message)

    expect(fake.calls.map((call) => call.url)).toEqual(['http://127.0.0.1:3203/emails', 'http://127.0.0.1:3203/emails'])
  })

  test('turns a 4xx answer into ResendError with the body name and message', async () => {
    const fake = fakeFetch(() =>
      json(422, { statusCode: 422, name: 'validation_error', message: 'The `to` field is invalid.' }),
    )
    const error = await rejection(createResendClient({ apiKey: 're_key', fetch: fake.fetch }).send(message))

    expect(error).toBeInstanceOf(ResendError)
    expect(error).toMatchObject({ status: 422, code: 'validation_error', message: 'The `to` field is invalid.' })
  })

  test('turns a 5xx answer without name or message into ResendError by status', async () => {
    const fake = fakeFetch(() => new Response('upstream down', { status: 503 }))
    const error = await rejection(createResendClient({ apiKey: 're_key', fetch: fake.fetch }).send(message))

    expect(error).toBeInstanceOf(ResendError)
    expect(error).toMatchObject({ status: 503, code: 'http_503', message: 'Resend answered 503' })
  })

  test('ignores a name or message that is not a string', async () => {
    const fake = fakeFetch(() => json(400, { name: 7, message: { text: 'x' } }))
    const error = await rejection(createResendClient({ apiKey: 're_key', fetch: fake.fetch }).send(message))

    expect(error).toMatchObject({ status: 400, code: 'http_400', message: 'Resend answered 400' })
  })

  test('never puts the html or the address in the error message', async () => {
    const fake = fakeFetch(() => json(500, {}))
    const error = (await rejection(createResendClient({ apiKey: 're_key', fetch: fake.fetch }).send(message))) as Error

    expect(error.message).not.toContain(message.to)
    expect(error.message).not.toContain(message.html)
  })

  test('turns a rejected fetch into a network_error with the original cause', async () => {
    const cause = new TypeError('connection refused')
    const fake = fakeFetch(() => Promise.reject(cause))
    const error = await rejection(createResendClient({ apiKey: 're_key', fetch: fake.fetch }).send(message))

    expect(error).toBeInstanceOf(ResendError)
    expect(error).toMatchObject({ status: 0, code: 'network_error', cause })
  })

  test('throws ResendConfigurationError naming the missing key', () => {
    expect(() => createResendClient({})).toThrow(ResendConfigurationError)
    expect(() => createResendClient({ apiKey: '' })).toThrow('Missing: apiKey')
  })
})

describe('createOptionalResendClient', () => {
  test('returns null without a key', () => {
    expect(createOptionalResendClient({})).toBeNull()
    expect(createOptionalResendClient({ apiKey: '' })).toBeNull()
  })

  test('returns a client with a key', () => {
    expect(createOptionalResendClient({ apiKey: 're_key' })).not.toBeNull()
  })
})
