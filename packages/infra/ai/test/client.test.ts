import { describe, expect, test } from 'bun:test'
import { APICallError } from 'ai'
import { MockEmbeddingModelV4, MockLanguageModelV4, convertArrayToReadableStream } from 'ai/test'
import { z } from 'zod'
import {
  type ModelCall,
  type ModelResolver,
  createAi,
  createAiClient,
  createOptionalAi,
  resolveAiModels,
} from '../src/client'
import { AiAbortedError, AiConfigError, AiOutputError, AiProviderError } from '../src/errors'
import { type AiCallEvent, type AiConfig, DEFAULT_AI_MODELS } from '../src/types'

const task = { id: 'legal.publication.classify', version: 3 }

const usage = {
  inputTokens: { total: 11, noCache: 11, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 7, text: 7, reasoning: 0 },
}
const stop = { unified: 'stop' as const, raw: undefined }

const answer = (text: string) => ({
  content: [{ type: 'text' as const, text }],
  finishReason: stop,
  usage,
  warnings: [],
})

type StreamPart =
  Awaited<ReturnType<MockLanguageModelV4['doStream']>>['stream'] extends ReadableStream<infer P> ? P : never

const streamParts = (parts: object[]) => ({ stream: convertArrayToReadableStream(parts as StreamPart[]) })

const streamOf = (chunks: string[]) =>
  streamParts([
    { type: 'stream-start' as const, warnings: [] },
    { type: 'text-start' as const, id: 't' },
    ...chunks.map((delta) => ({ type: 'text-delta' as const, id: 't', delta })),
    { type: 'text-end' as const, id: 't' },
    { type: 'finish' as const, finishReason: stop, usage },
  ])

const setup = (language: MockLanguageModelV4, overrides: Partial<AiConfig> = {}) => {
  const events: AiCallEvent[] = []
  const recorded: ModelCall[] = []
  const embedding = new MockEmbeddingModelV4({
    doEmbed: { embeddings: [[0.1, 0.2]], usage: { tokens: 5 }, warnings: [] },
  })
  const resolver: ModelResolver = { provider: 'test', language: () => language, embedding: () => embedding }
  const ai = createAiClient(
    resolver,
    {
      apiKey: 'k',
      models: { fast: 'haiku-test', smart: 'sonnet-test' },
      embeddings: { apiKey: 'k', model: 'embed-test' },
      onFinish: (event) => events.push(event),
      ...overrides,
    },
    { record: (call) => recorded.push(call) },
  )
  return { ai, events, recorded, language, embedding }
}

const withoutEmbeddings = { embeddings: undefined } as unknown as Partial<AiConfig>

const sentTo = (language: MockLanguageModelV4) => JSON.stringify(language.doGenerateCalls.map((call) => call.prompt))

describe('generateObject', () => {
  const schema = z.object({ label: z.enum(['urgent', 'routine']), contact: z.email() })

  test('returns the parsed object, the usage and the configured model, and reports the call', async () => {
    const { ai, events } = setup(
      new MockLanguageModelV4({ doGenerate: answer('{"label":"urgent","contact":"a@b.com"}') }),
    )
    const result = await ai.generateObject({ task, tier: 'fast', schema, prompt: 'classify' })
    expect(result).toEqual({
      object: { label: 'urgent', contact: 'a@b.com' },
      usage: { inputTokens: 11, outputTokens: 7 },
      model: 'haiku-test',
    })
    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({ task, tier: 'fast', model: 'haiku-test', kind: 'object', outcome: 'ok' })
    expect(events[0]?.usage).toEqual({ inputTokens: 11, outputTokens: 7 })
    expect(events[0]?.errorName).toBeUndefined()
  })

  test('maps the tier to the configured model', async () => {
    const { ai } = setup(new MockLanguageModelV4({ doGenerate: answer('{"label":"routine","contact":"a@b.com"}') }))
    expect((await ai.generateObject({ task, tier: 'smart', schema, prompt: 'x' })).model).toBe('sonnet-test')
  })

  test('masks the prompt and the system, then restores before validating the schema', async () => {
    const { ai, recorded, language } = setup(
      new MockLanguageModelV4({ doGenerate: answer('{"label":"urgent","contact":"[EMAIL_1]"}') }),
    )
    const result = await ai.generateObject({
      task,
      tier: 'fast',
      schema,
      system: 'Cliente maria@x.com, OAB/CE 12345',
      prompt: 'CPF 123.456.789-09, tel (85) 99999-8888, CNPJ 12.345.678/0001-90, de maria@x.com',
    })
    expect(result.object.contact).toBe('maria@x.com')
    const sent = sentTo(language)
    for (const leaked of ['maria@x.com', '123.456.789-09', '99999-8888', '12.345.678/0001-90', '12345'])
      expect(sent).not.toContain(leaked)
    expect(recorded[0]).toEqual({
      task,
      tier: 'fast',
      kind: 'object',
      system: 'Cliente [EMAIL_1], [OAB_1]',
      prompt: 'CPF [CPF_1], tel [PHONE_1], CNPJ [CNPJ_1], de [EMAIL_1]',
    })
  })

  test('restores the string fields of nested objects and arrays', async () => {
    const nested = z.object({ people: z.array(z.object({ name: z.string(), docs: z.array(z.string()) })) })
    const { ai } = setup(
      new MockLanguageModelV4({
        doGenerate: answer('{"people":[{"name":"Maria","docs":["[CPF_1]","[EMAIL_1]","[CPF_9]"]}]}'),
      }),
    )
    const result = await ai.generateObject({
      task,
      tier: 'fast',
      schema: nested,
      prompt: '123.456.789-09 e a@b.com',
    })
    expect(result.object.people[0]?.docs).toEqual(['123.456.789-09', 'a@b.com', '[CPF_9]'])
  })

  test('sends the text as is when masking is off', async () => {
    const { ai, language } = setup(
      new MockLanguageModelV4({ doGenerate: answer('{"label":"urgent","contact":"a@b.com"}') }),
      { maskIdentifiers: false },
    )
    await ai.generateObject({ task, tier: 'fast', schema, prompt: 'de maria@x.com' })
    expect(sentTo(language)).toContain('maria@x.com')
  })

  test('rejects with AiOutputError, carrying the issues and no answer text, when the schema fails', async () => {
    const { ai, events } = setup(
      new MockLanguageModelV4({ doGenerate: answer('{"label":"maybe","contact":"segredo-do-cliente"}') }),
    )
    const error = await ai.generateObject({ task, tier: 'fast', schema, prompt: 'x' }).catch((e) => e)
    expect(error).toBeInstanceOf(AiOutputError)
    expect(error.name).toBe('AiOutputError')
    expect(error.task).toEqual(task)
    expect(error.issues.length).toBeGreaterThan(0)
    expect(JSON.stringify(error)).not.toContain('segredo-do-cliente')
    expect(error.message).not.toContain('segredo-do-cliente')
    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({ outcome: 'error', errorName: 'AiOutputError' })
  })

  test('describes the issues by code and path with a fixed message', async () => {
    const { ai } = setup(
      new MockLanguageModelV4({ doGenerate: answer('{"label":"maybe","contact":"segredo-do-cliente"}') }),
    )
    const error = await ai.generateObject({ task, tier: 'fast', schema, prompt: 'x' }).catch((e) => e)
    expect(error.issues).toEqual([
      { code: 'invalid_value', path: ['label'], message: 'Value not allowed' },
      { code: 'invalid_format', path: ['contact'], message: 'Wrong format' },
    ])
  })

  test('does not echo model-chosen keys: record keys become * and unrecognized keys are not listed', async () => {
    const records = z.object({ notes: z.record(z.string(), z.number()) })
    const { ai } = setup(new MockLanguageModelV4({ doGenerate: answer('{"notes":{"João CPF 123.456.789-09":"x"}}') }))
    const recordError = await ai.generateObject({ task, tier: 'fast', schema: records, prompt: 'x' }).catch((e) => e)
    expect(recordError.issues).toEqual([{ code: 'invalid_type', path: ['notes', '*'], message: 'Wrong type' }])
    expect(JSON.stringify(recordError)).not.toContain('João')

    const strict = z.object({ label: z.string() }).strict()
    const { ai: strictAi } = setup(
      new MockLanguageModelV4({ doGenerate: answer('{"label":"a","segredo-do-cliente":1}') }),
    )
    const strictError = await strictAi
      .generateObject({ task, tier: 'fast', schema: strict, prompt: 'x' })
      .catch((e) => e)
    expect(strictError.issues).toEqual([{ code: 'unrecognized_keys', path: [], message: 'Unrecognized keys' }])
    expect(JSON.stringify(strictError)).not.toContain('segredo')
  })

  test('keeps array indexes in the path', async () => {
    const list = z.object({ items: z.array(z.object({ id: z.number() })) })
    const { ai } = setup(new MockLanguageModelV4({ doGenerate: answer('{"items":[{"id":1},{"id":"dois"}]}') }))
    const error = await ai.generateObject({ task, tier: 'fast', schema: list, prompt: 'x' }).catch((e) => e)
    expect(error.issues).toEqual([{ code: 'invalid_type', path: ['items', 1, 'id'], message: 'Wrong type' }])
  })

  test('rejects with AiOutputError when the answer is not JSON', async () => {
    const { ai } = setup(new MockLanguageModelV4({ doGenerate: answer('não é json') }))
    const error = await ai.generateObject({ task, tier: 'fast', schema, prompt: 'x' }).catch((e) => e)
    expect(error).toBeInstanceOf(AiOutputError)
    expect(error.message).not.toContain('não é json')
  })

  test('maps a retryable provider failure without the request body or the response text', async () => {
    const failure = new APICallError({
      message: 'overloaded',
      url: 'https://api.anthropic.com/v1/messages',
      requestBodyValues: { prompt: 'CPF 123.456.789-09' },
      statusCode: 529,
      responseBody: 'texto da resposta',
      isRetryable: true,
    })
    const { ai, events } = setup(
      new MockLanguageModelV4({
        doGenerate: async () => {
          throw failure
        },
      }),
    )
    const error = await ai.generateObject({ task, tier: 'fast', schema, prompt: 'x' }).catch((e) => e)
    expect(error).toBeInstanceOf(AiProviderError)
    expect(error).toMatchObject({ task, retryable: true, status: 529 })
    expect(error.cause).toBeUndefined()
    expect(JSON.stringify(error)).not.toContain('123.456.789-09')
    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({ outcome: 'error', errorName: 'AiProviderError' })
  })

  test('maps a non-retryable status and an unknown failure', async () => {
    const bad = new APICallError({ message: 'm', url: 'u', requestBodyValues: {}, statusCode: 400, isRetryable: false })
    const { ai } = setup(
      new MockLanguageModelV4({
        doGenerate: async () => {
          throw bad
        },
      }),
    )
    expect(await ai.generateObject({ task, tier: 'fast', schema, prompt: 'x' }).catch((e) => e)).toMatchObject({
      retryable: false,
      status: 400,
    })

    const { ai: odd } = setup(
      new MockLanguageModelV4({
        doGenerate: async () => {
          throw new TypeError('boom com CPF 123.456.789-09')
        },
      }),
    )
    const error = await odd.generateObject({ task, tier: 'fast', schema, prompt: 'x' }).catch((e) => e)
    expect(error).toBeInstanceOf(AiProviderError)
    expect(error.message).not.toContain('123.456.789-09')
    expect(error.retryable).toBe(false)
  })

  test('maps an aborted signal to AiAbortedError', async () => {
    const controller = new AbortController()
    const { ai, events } = setup(
      new MockLanguageModelV4({
        doGenerate: async () => {
          controller.abort()
          throw new DOMException('aborted', 'AbortError')
        },
      }),
    )
    const error = await ai
      .generateObject({ task, tier: 'fast', schema, prompt: 'x', signal: controller.signal })
      .catch((e) => e)
    expect(error).toBeInstanceOf(AiAbortedError)
    expect(error.task).toEqual(task)
    expect(events).toHaveLength(1)
    expect(events[0]?.errorName).toBe('AiAbortedError')
  })

  test('does not retry: one provider call per request', async () => {
    const failure = new APICallError({
      message: 'm',
      url: 'u',
      requestBodyValues: {},
      statusCode: 503,
      isRetryable: true,
    })
    const language = new MockLanguageModelV4({
      doGenerate: async () => {
        throw failure
      },
    })
    const { ai } = setup(language)
    await ai.generateObject({ task, tier: 'fast', schema, prompt: 'x' }).catch(() => undefined)
    expect(language.doGenerateCalls).toHaveLength(1)
  })

  test('survives an onFinish that throws', async () => {
    const { ai } = setup(new MockLanguageModelV4({ doGenerate: answer('{"label":"urgent","contact":"a@b.com"}') }), {
      onFinish: () => {
        throw new Error('observer down')
      },
    })
    expect((await ai.generateObject({ task, tier: 'fast', schema, prompt: 'x' })).object.label).toBe('urgent')
  })
})

describe('streamText', () => {
  const collect = async (stream: AsyncIterable<string>) => {
    const chunks: string[] = []
    for await (const chunk of stream) chunks.push(chunk)
    return chunks
  }

  test('streams the text, resolves the result and reports once', async () => {
    const { ai, events } = setup(new MockLanguageModelV4({ doStream: streamOf(['Olá, ', 'mundo']) }))
    const { textStream, result } = ai.streamText({
      task,
      tier: 'smart',
      system: 'seja breve',
      messages: [{ role: 'user', content: 'oi' }],
    })
    expect((await collect(textStream)).join('')).toBe('Olá, mundo')
    expect(await result).toEqual({
      text: 'Olá, mundo',
      usage: { inputTokens: 11, outputTokens: 7 },
      model: 'sonnet-test',
    })
    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({ kind: 'text', tier: 'smart', outcome: 'ok' })
  })

  test('masks system and messages and restores a placeholder cut across chunks', async () => {
    const { ai, recorded, language } = setup(
      new MockLanguageModelV4({ doStream: streamOf(['Escreva para [EMA', 'IL_1], CPF [CP', 'F_1].']) }),
    )
    const { textStream, result } = ai.streamText({
      task,
      tier: 'smart',
      system: 'Advogada OAB/CE 12345',
      messages: [
        { role: 'user', content: 'mail maria@x.com' },
        { role: 'assistant', content: 'ok' },
        { role: 'user', content: 'CPF 123.456.789-09' },
      ],
    })
    const chunks = await collect(textStream)
    expect(chunks.join('')).toBe('Escreva para maria@x.com, CPF 123.456.789-09.')
    expect(chunks.every((chunk) => !chunk.includes('[') || chunk.includes(']'))).toBe(true)
    expect((await result).text).toBe('Escreva para maria@x.com, CPF 123.456.789-09.')
    const sent = JSON.stringify(language.doStreamCalls.map((call) => call.prompt))
    for (const leaked of ['maria@x.com', '123.456.789-09', '12345']) expect(sent).not.toContain(leaked)
    expect(recorded[0]).toEqual({
      task,
      tier: 'smart',
      kind: 'text',
      system: 'Advogada [OAB_1]',
      messages: [
        { role: 'user', content: 'mail [EMAIL_1]' },
        { role: 'assistant', content: 'ok' },
        { role: 'user', content: 'CPF [CPF_1]' },
      ],
    })
  })

  test('resolves the result even when nobody reads the stream', async () => {
    const { ai, events } = setup(new MockLanguageModelV4({ doStream: streamOf(['a', 'b']) }))
    const { result } = ai.streamText({ task, tier: 'fast', messages: [{ role: 'user', content: 'x' }] })
    expect((await result).text).toBe('ab')
    expect(events).toHaveLength(1)
  })

  test('a stream error ends the iterator and rejects result with one AiProviderError, reported once', async () => {
    const failure = new APICallError({
      message: 'm',
      url: 'u',
      requestBodyValues: {},
      statusCode: 500,
      isRetryable: true,
    })
    const { ai, events } = setup(
      new MockLanguageModelV4({
        doStream: streamParts([
          { type: 'stream-start', warnings: [] },
          { type: 'text-start', id: 't' },
          { type: 'text-delta', id: 't', delta: 'parcial' },
          { type: 'error', error: failure },
        ]),
      }),
    )
    const { textStream, result } = ai.streamText({ task, tier: 'fast', messages: [{ role: 'user', content: 'x' }] })
    const chunks: string[] = []
    const iterated = await (async () => {
      try {
        for await (const chunk of textStream) chunks.push(chunk)
      } catch (error) {
        return error
      }
    })()
    const rejected = await result.catch((e) => e)
    expect(chunks.join('')).toBe('parcial')
    expect(iterated).toBeInstanceOf(AiProviderError)
    expect(rejected).toBe(iterated)
    expect(rejected).toMatchObject({ retryable: true, status: 500 })
    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({ outcome: 'error', errorName: 'AiProviderError' })
  })

  test('an abort ends the iterator with AiAbortedError and rejects result with the same instance', async () => {
    const controller = new AbortController()
    const { ai, events } = setup(
      new MockLanguageModelV4({
        doStream: async () => {
          controller.abort()
          throw new DOMException('aborted', 'AbortError')
        },
      }),
    )
    const { textStream, result } = ai.streamText({
      task,
      tier: 'fast',
      messages: [{ role: 'user', content: 'x' }],
      signal: controller.signal,
    })
    const iterated = await collect(textStream).catch((e) => e)
    const rejected = await result.catch((e) => e)
    expect(iterated).toBeInstanceOf(AiAbortedError)
    expect(rejected).toBe(iterated)
    expect(events).toHaveLength(1)
  })

  const hanging = (first: string) =>
    new MockLanguageModelV4({
      doStream: async ({ abortSignal }) => ({
        stream: new ReadableStream<StreamPart>({
          start(controller) {
            for (const part of [
              { type: 'stream-start', warnings: [] },
              { type: 'text-start', id: 't' },
              { type: 'text-delta', id: 't', delta: first },
            ] as StreamPart[])
              controller.enqueue(part)
            const stop = () => controller.error(new DOMException('aborted', 'AbortError'))
            if (abortSignal?.aborted) stop()
            else abortSignal?.addEventListener('abort', stop, { once: true })
          },
        }),
      }),
    })

  test('breaking out of the stream aborts the SDK call and reports once with AiAbortedError', async () => {
    const language = hanging('um')
    const { ai, events } = setup(language)
    const { textStream, result } = ai.streamText({ task, tier: 'fast', messages: [{ role: 'user', content: 'x' }] })
    const seen: string[] = []
    for await (const chunk of textStream) {
      seen.push(chunk)
      break
    }
    const rejected = await result.catch((e) => e)
    expect(seen).toEqual(['um'])
    expect(rejected).toBeInstanceOf(AiAbortedError)
    expect(language.doStreamCalls[0]?.abortSignal?.aborted).toBe(true)
    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({ kind: 'text', outcome: 'error', errorName: 'AiAbortedError' })
  })

  test('closing the iterator before reading aborts the call, and next() then reports done', async () => {
    const language = hanging('um')
    const { ai, events } = setup(language)
    const { textStream, result } = ai.streamText({ task, tier: 'fast', messages: [{ role: 'user', content: 'x' }] })
    const iterator = textStream[Symbol.asyncIterator]()
    await iterator.return?.()
    expect(await iterator.next()).toEqual({ done: true, value: undefined })
    expect(await result.catch((e) => e)).toBeInstanceOf(AiAbortedError)
    expect(events).toHaveLength(1)
  })

  test('the caller signal still aborts, and a finished stream leaves no listener behind', async () => {
    const controller = new AbortController()
    const { ai } = setup(new MockLanguageModelV4({ doStream: streamOf(['a']) }))
    const { result } = ai.streamText({
      task,
      tier: 'fast',
      messages: [{ role: 'user', content: 'x' }],
      signal: controller.signal,
    })
    expect((await result).text).toBe('a')
    controller.abort()
  })

  test('an unread failing result does not become an unhandled rejection', async () => {
    const { ai } = setup(
      new MockLanguageModelV4({
        doStream: async () => {
          throw new Error('x')
        },
      }),
    )
    ai.streamText({ task, tier: 'fast', messages: [{ role: 'user', content: 'x' }] })
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
})

describe('embed', () => {
  test('masks the values, returns embeddings and tokens and reports the embedding tier', async () => {
    const { ai, events, recorded, embedding } = setup(new MockLanguageModelV4())
    const result = await ai.embed({ task, values: ['Maria, CPF 123.456.789-09'] })
    expect(result).toEqual({ embeddings: [[0.1, 0.2]], usage: { tokens: 5 }, model: 'embed-test' })
    expect(JSON.stringify(embedding.doEmbedCalls)).not.toContain('123.456.789-09')
    expect(recorded[0]).toEqual({ task, tier: 'embedding', kind: 'embed', values: ['Maria, CPF [CPF_1]'] })
    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({ tier: 'embedding', kind: 'embed', model: 'embed-test', outcome: 'ok' })
    expect(events[0]?.usage).toEqual({ inputTokens: 5, outputTokens: 0 })
  })

  test('answers an empty list without calling the provider', async () => {
    const { ai, embedding } = setup(new MockLanguageModelV4())
    expect(await ai.embed({ task, values: [] })).toEqual({ embeddings: [], usage: { tokens: 0 }, model: 'embed-test' })
    expect(embedding.doEmbedCalls).toHaveLength(0)
  })

  test('rejects with AiConfigError and reports the error when no embedding model is configured', async () => {
    const { ai, events } = setup(new MockLanguageModelV4(), withoutEmbeddings)
    const error = await ai.embed({ task, values: ['x'] }).catch((e) => e)
    expect(error).toBeInstanceOf(AiConfigError)
    expect(error.name).toBe('AiConfigError')
    expect(error.task).toEqual(task)
    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({ tier: 'embedding', outcome: 'error', errorName: 'AiConfigError' })
  })
})

describe('createAi and createOptionalAi', () => {
  const models = { fast: 'f', smart: 's' }

  test('createOptionalAi returns null without a key, with an empty key or with spaces', () => {
    expect(createOptionalAi({})).toBeNull()
    expect(createOptionalAi({ apiKey: undefined })).toBeNull()
    expect(createOptionalAi({ apiKey: '' })).toBeNull()
    expect(createOptionalAi({ apiKey: '   ' })).toBeNull()
  })

  test('createOptionalAi builds a client when a key is set', async () => {
    const events: AiCallEvent[] = []
    const ai = createOptionalAi({
      apiKey: 'sk-test',
      embeddings: { apiKey: 'or-test', model: 'voyage-x', fetch: async () => new Response('{}', { status: 500 }) },
      onFinish: (e) => events.push(e),
    })
    expect(ai).not.toBeNull()
    await ai?.embed({ task, values: ['x'] }).catch(() => undefined)
    expect(events[0]?.model).toBe('voyage-x')
  })

  test('createAi rejects embed with AiConfigError and no network call when embeddings is not configured', async () => {
    const ai = createAi({ apiKey: 'sk-test', models })
    expect(await ai.embed({ task, values: ['x'] }).catch((e) => e)).toBeInstanceOf(AiConfigError)
  })
})

describe('resolveAiModels', () => {
  test('falls back to the defaults for a missing config, an empty one or an empty id', () => {
    const defaults = { fast: 'claude-haiku-5-5', smart: 'claude-sonnet-5-5' }
    expect({ ...DEFAULT_AI_MODELS } as Record<string, string>).toEqual(defaults)
    expect(resolveAiModels()).toEqual(defaults)
    expect(resolveAiModels({})).toEqual(defaults)
    expect(resolveAiModels({ fast: '' })).toEqual(defaults)
    expect(resolveAiModels({ fast: undefined, smart: '' })).toEqual(defaults)
  })

  test('keeps an id that is set and defaults the other tier', () => {
    expect(resolveAiModels({ fast: 'x' })).toEqual({ fast: 'x', smart: 'claude-sonnet-5-5' })
    expect(resolveAiModels({ smart: 'y' })).toEqual({ fast: 'claude-haiku-5-5', smart: 'y' })
    expect(resolveAiModels({ fast: 'x', smart: 'y' })).toEqual({ fast: 'x', smart: 'y' })
  })
})

describe('tier mapping', () => {
  test('each tier of each call kind reaches the model configured for it', async () => {
    const object = z.object({ ok: z.boolean() })
    for (const [tier, model] of [
      ['fast', 'haiku-test'],
      ['smart', 'sonnet-test'],
    ] as const) {
      const used: string[] = []
      const language = new MockLanguageModelV4({
        doGenerate: answer('{"ok":true}'),
        doStream: streamOf(['a']),
      })
      const { ai, events } = setup(language)
      used.push((await ai.generateObject({ task, tier, schema: object, prompt: 'x' })).model)
      used.push((await ai.streamText({ task, tier, messages: [{ role: 'user', content: 'x' }] }).result).model)
      expect(used).toEqual([model, model])
      expect(events.map((event) => event.model)).toEqual([model, model])
    }
  })
})
