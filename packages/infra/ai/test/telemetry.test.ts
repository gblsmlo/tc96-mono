import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import { AsyncLocalStorage } from 'node:async_hooks'
import {
  type Context,
  type ContextManager,
  ROOT_CONTEXT,
  SpanKind,
  SpanStatusCode,
  context,
  trace,
} from '@opentelemetry/api'
import {
  InMemorySpanExporter,
  type ReadableSpan,
  type SpanProcessor,
  SimpleSpanProcessor,
  TracerProvider,
} from '@opentelemetry/sdk-trace'
import { APICallError } from 'ai'
import { MockLanguageModelV4, convertArrayToReadableStream } from 'ai/test'
import { z } from 'zod'
import { type ModelResolver, createAiClient } from '../src/client'
import { AiAbortedError, AiConfigError, AiOutputError, AiProviderError } from '../src/errors'
import { AI_ATTR } from '../src/telemetry'
import { createMockAi } from '../src/testing'
import type { AiCallEvent, AiClient } from '../src/types'

class AsyncLocalStorageContextManager implements ContextManager {
  private readonly storage = new AsyncLocalStorage<Context>()
  active() {
    return this.storage.getStore() ?? ROOT_CONTEXT
  }
  with<A extends unknown[], F extends (...args: A) => ReturnType<F>>(
    ctx: Context,
    fn: F,
    thisArg?: ThisParameterType<F>,
    ...args: A
  ): ReturnType<F> {
    return this.storage.run(ctx, () => fn.call(thisArg as ThisParameterType<F>, ...args))
  }
  bind<T>(_ctx: Context, target: T): T {
    return target
  }
  enable() {
    return this
  }
  disable() {
    this.storage.disable()
    return this
  }
}

const exporter = new InMemorySpanExporter()
const provider = new TracerProvider({ spanProcessors: [new SimpleSpanProcessor({ exporter })] })

const unregister = () => {
  trace.disable()
  context.disable()
}
const register = (using: TracerProvider = provider) => {
  unregister()
  trace.setGlobalTracerProvider(using)
  context.setGlobalContextManager(new AsyncLocalStorageContextManager())
}
const exported = async () => {
  await provider.forceFlush()
  return exporter.getFinishedSpans()
}
const only = async (): Promise<ReadableSpan> => {
  const spans = await exported()
  expect(spans).toHaveLength(1)
  return spans[0] as ReadableSpan
}

afterAll(unregister)

const object = { id: 'legal.publication.classify', version: 3 }
const text = { id: 'legal.petition.draft', version: 2 }
const embedding = { id: 'search.embed', version: 1 }
const schema = z.object({ label: z.string() })
const messages = [{ role: 'user' as const, content: 'oi' }]

const PROMPT = 'Publicacao sigilosa do processo do cliente Fulano de Tal'
const ANSWER = 'Resposta confidencial sobre a rescisao do contrato'
const CPF = '123.456.789-09'

const drain = async (stream: AsyncIterable<string>) => {
  for await (const _chunk of stream);
}

const withEvents = (script: Parameters<typeof createMockAi>[0], options: Parameters<typeof createMockAi>[1] = {}) => {
  const events: AiCallEvent[] = []
  const ai = createMockAi(script, { ...options, onFinish: (event) => events.push(event) })
  return { ai, events }
}

describe('call span', () => {
  beforeEach(() => {
    register()
    exporter.reset()
  })

  test('generateObject exports one CLIENT span ai.object with the gen_ai and tc96 attributes', async () => {
    const { ai } = withEvents({ [object.id]: { object: { label: 'ok' } } })
    await ai.generateObject({ task: object, tier: 'smart', schema, prompt: 'x' })
    const span = await only()
    expect(span.name).toBe('ai.object')
    expect(span.kind).toBe(SpanKind.CLIENT)
    expect(span.status.code).toBe(SpanStatusCode.UNSET)
    expect(span.instrumentationScope.name).toBe('tc96.ai')
    expect(span.attributes).toEqual({
      'gen_ai.operation.name': 'generate_content',
      'gen_ai.provider.name': 'tc96.mock',
      'gen_ai.request.model': 'claude-sonnet-5-5',
      'gen_ai.usage.input_tokens': 1,
      'gen_ai.usage.output_tokens': 1,
      'tc96.ai.task.id': object.id,
      'tc96.ai.task.version': 3,
      'tc96.ai.tier': 'smart',
      'tc96.ai.outcome': 'ok',
    })
    expect(span.events).toEqual([])
  })

  test('the attribute names come from the one constant map', () => {
    expect((Object.values(AI_ATTR) as string[]).sort()).toEqual(
      [
        'error.type',
        'gen_ai.operation.name',
        'gen_ai.provider.name',
        'gen_ai.request.model',
        'gen_ai.usage.input_tokens',
        'gen_ai.usage.output_tokens',
        'tc96.ai.attr.',
        'tc96.ai.outcome',
        'tc96.ai.task.id',
        'tc96.ai.task.version',
        'tc96.ai.tier',
        'tc96.ai.tool_calls',
      ].sort(),
    )
  })

  test('streamText exports ai.text and embed exports ai.embeddings with input tokens only', async () => {
    const { ai } = withEvents({
      [text.id]: { text: ['a', 'b'] },
      [embedding.id]: { embeddings: [[0.1, 0.2]] },
    })
    const stream = ai.streamText({ task: text, tier: 'fast', messages })
    await drain(stream.textStream)
    await stream.result
    await ai.embed({ task: embedding, values: ['abcdefgh'] })
    const [streamed, embedded] = await exported()
    expect(streamed?.name).toBe('ai.text')
    expect(streamed?.attributes['gen_ai.operation.name']).toBe('generate_content')
    expect(streamed?.attributes['tc96.ai.tier']).toBe('fast')
    expect(embedded?.name).toBe('ai.embed')
    expect(embedded?.attributes).toEqual({
      'gen_ai.operation.name': 'embeddings',
      'gen_ai.provider.name': 'tc96.mock',
      'gen_ai.request.model': 'mock-embedding',
      'gen_ai.usage.input_tokens': 2,
      'tc96.ai.task.id': embedding.id,
      'tc96.ai.task.version': 1,
      'tc96.ai.tier': 'embedding',
      'tc96.ai.outcome': 'ok',
    })
  })

  test('is a child of the active span', async () => {
    const { ai } = withEvents({ [object.id]: { object: { label: 'ok' } } })
    const parent = trace.getTracer('test').startSpan('parent')
    await context.with(trace.setSpan(context.active(), parent), () =>
      ai.generateObject({ task: object, tier: 'fast', schema, prompt: 'x' }),
    )
    parent.end()
    const call = (await exported()).find((span) => span.name === 'ai.object')
    expect(call?.parentSpanContext?.spanId).toBe(parent.spanContext().spanId)
    expect(call?.spanContext().traceId).toBe(parent.spanContext().traceId)
  })

  test('a failed call sets ERROR, the outcome, error.type and one exception built from the gateway error', async () => {
    const { ai, events } = withEvents({ [object.id]: { object: { wrong: 1 } } })
    const error = await ai.generateObject({ task: object, tier: 'fast', schema, prompt: 'x' }).catch((e) => e)
    expect(error).toBeInstanceOf(AiOutputError)
    const span = await only()
    expect(span.status).toEqual({ code: SpanStatusCode.ERROR, message: 'AiOutputError' })
    expect(span.attributes['tc96.ai.outcome']).toBe('error')
    expect(span.attributes['error.type']).toBe('AiOutputError')
    expect(span.attributes['gen_ai.usage.input_tokens']).toBe(1)
    expect(span.events).toHaveLength(1)
    expect(span.events[0]?.name).toBe('exception')
    expect(span.events[0]?.attributes).toEqual({
      'exception.type': 'AiOutputError',
      'exception.message': error.message,
    })
    expect(events[0]).toMatchObject({ outcome: 'error', errorName: 'AiOutputError' })
  })

  test('a provider failure records the gateway error, never the provider error, its body or its cause', async () => {
    const failure = new APICallError({
      message: `overloaded ${PROMPT}`,
      url: 'https://api.anthropic.com/v1/messages',
      requestBodyValues: { prompt: `${PROMPT} ${CPF}` },
      statusCode: 529,
      responseBody: `echo ${ANSWER}`,
      isRetryable: true,
    })
    const { ai } = clientOver(
      new MockLanguageModelV4({
        doGenerate: async () => {
          throw failure
        },
      }),
    )
    const error = await ai.generateObject({ task: object, tier: 'fast', schema, prompt: PROMPT }).catch((e) => e)
    expect(error).toBeInstanceOf(AiProviderError)
    const span = await only()
    expect(span.attributes['error.type']).toBe('AiProviderError')
    expect(span.events[0]?.attributes).toEqual({
      'exception.type': 'AiProviderError',
      'exception.message': error.message,
    })
    expect(span.attributes).not.toHaveProperty('gen_ai.usage.input_tokens')
    expect(JSON.stringify(span.events)).not.toContain('overloaded')
  })

  test('a failure before a model answers keeps the configured model and omits usage; with no model it is omitted', async () => {
    const withModel = clientOver(new MockLanguageModelV4(), { embeddingModel: undefined })
    const error = await withModel.ai.embed({ task: embedding, values: ['x'] }).catch((e) => e)
    expect(error).toBeInstanceOf(AiConfigError)
    const span = await only()
    expect(span.attributes).toEqual({
      'gen_ai.operation.name': 'embeddings',
      'gen_ai.provider.name': 'test',
      'tc96.ai.task.id': embedding.id,
      'tc96.ai.task.version': 1,
      'tc96.ai.tier': 'embedding',
      'tc96.ai.outcome': 'error',
      'error.type': 'AiConfigError',
    })
    expect(withModel.events[0]).toMatchObject({ model: '', usage: { inputTokens: 0, outputTokens: 0 } })

    exporter.reset()
    await withModel.ai.generateObject({ task: object, tier: 'fast', schema, prompt: 'x' }).catch(() => undefined)
    const configured = await only()
    expect(configured.attributes['gen_ai.request.model']).toBe('haiku-test')
    expect(configured.attributes).not.toHaveProperty('gen_ai.usage.input_tokens')
  })

  test('copies the caller attributes to the span and to the event; a call without them has neither', async () => {
    const { ai, events } = withEvents({
      [object.id]: { object: { label: 'ok' } },
      [embedding.id]: { embeddings: [[1]] },
    })
    const attributes = { organizationId: 'o1', userId: 'u1' }
    await ai.generateObject({ task: object, tier: 'fast', schema, prompt: 'x', attributes })
    await ai.embed({ task: embedding, values: ['x'] })
    const [withAttributes, without] = await exported()
    expect(withAttributes?.attributes['tc96.ai.attr.organizationId']).toBe('o1')
    expect(withAttributes?.attributes['tc96.ai.attr.userId']).toBe('u1')
    expect(events[0]?.attributes).toEqual(attributes)
    expect(Object.keys(without?.attributes ?? {}).filter((key) => key.startsWith('tc96.ai.attr.'))).toEqual([])
    expect(events[1]).not.toHaveProperty('attributes')
  })

  test('the stream and embed inputs take attributes too', async () => {
    const { ai, events } = withEvents({
      [text.id]: { text: 'a' },
      [embedding.id]: { embeddings: [[1]] },
    })
    const attributes = { userId: 'u9' }
    const stream = ai.streamText({ task: text, tier: 'fast', messages, attributes })
    await drain(stream.textStream)
    await ai.embed({ task: embedding, values: ['x'], attributes })
    const spans = await exported()
    expect(spans.map((span) => span.attributes['tc96.ai.attr.userId'])).toEqual(['u9', 'u9'])
    expect(events.map((event) => event.attributes)).toEqual([attributes, attributes])
  })

  test('the event carries the ids of the exported span, and onFinish runs with that span active', async () => {
    const seen: Array<string | undefined> = []
    const events: AiCallEvent[] = []
    const ai = createMockAi(
      { [object.id]: { object: { label: 'ok' } }, [text.id]: { text: 'a' } },
      {
        onFinish: (event) => {
          events.push(event)
          seen.push(trace.getActiveSpan()?.spanContext().spanId)
        },
      },
    )
    await ai.generateObject({ task: object, tier: 'fast', schema, prompt: 'x' })
    const stream = ai.streamText({ task: text, tier: 'fast', messages })
    await drain(stream.textStream)
    await stream.result
    const spans = await exported()
    expect(spans).toHaveLength(2)
    spans.forEach((span, index) => {
      expect(events[index]?.traceId).toBe(span.spanContext().traceId)
      expect(events[index]?.spanId).toBe(span.spanContext().spanId)
      expect(seen[index]).toBe(span.spanContext().spanId)
    })
  })

  test('a throwing observer does not fail the call and the span still ends', async () => {
    const ai = createMockAi(
      { [object.id]: { object: { label: 'ok' } } },
      {
        onFinish: () => {
          throw new Error('observer')
        },
      },
    )
    expect(await ai.generateObject({ task: object, tier: 'fast', schema, prompt: 'x' })).toMatchObject({
      object: { label: 'ok' },
    })
    expect((await only()).attributes['tc96.ai.outcome']).toBe('ok')
  })
})

describe('stream span', () => {
  beforeEach(() => {
    register()
    exporter.reset()
  })

  const hanging = () =>
    new MockLanguageModelV4({
      doStream: async ({ abortSignal }) => ({
        stream: new ReadableStream({
          start(controller) {
            for (const part of [
              { type: 'stream-start', warnings: [] },
              { type: 'text-start', id: 't' },
              { type: 'text-delta', id: 't', delta: 'um' },
            ])
              controller.enqueue(part as never)
            const stop = () => controller.error(new DOMException('aborted', 'AbortError'))
            if (abortSignal?.aborted) stop()
            else abortSignal?.addEventListener('abort', stop, { once: true })
          },
        }),
      }),
    })

  test('ends once when the stream finishes, with the outcome and the usage', async () => {
    const { ai, events } = withEvents({ [text.id]: { text: ['a', 'b'] } })
    const { textStream, result } = ai.streamText({ task: text, tier: 'fast', messages })
    expect(await exported()).toHaveLength(0)
    await drain(textStream)
    await result
    const span = await only()
    expect(span.ended).toBe(true)
    expect(span.attributes['tc96.ai.outcome']).toBe('ok')
    expect(span.attributes['gen_ai.usage.input_tokens']).toBe(1)
    expect(span.attributes['gen_ai.usage.output_tokens']).toBe(1)
    expect(events).toHaveLength(1)
  })

  test('ends with ERROR and AiProviderError when the stream errors', async () => {
    const { ai, events } = clientOver(
      new MockLanguageModelV4({
        doStream: async () => ({
          stream: convertArrayToReadableStream([
            { type: 'stream-start', warnings: [] },
            { type: 'error', error: new Error(`boom ${PROMPT}`) },
          ] as never[]),
        }),
      }),
    )
    const stream = ai.streamText({ task: text, tier: 'fast', messages })
    const iterated = await drain(stream.textStream).catch((e) => e)
    expect(iterated).toBeInstanceOf(AiProviderError)
    await stream.result.catch(() => undefined)
    const span = await only()
    expect(span.status.code).toBe(SpanStatusCode.ERROR)
    expect(span.attributes['error.type']).toBe('AiProviderError')
    expect(span.attributes['tc96.ai.outcome']).toBe('error')
    expect(JSON.stringify(span.events)).not.toContain('boom')
    expect(events).toHaveLength(1)
  })

  test('ends with AiAbortedError when the caller signal aborts', async () => {
    const controller = new AbortController()
    const { ai, events } = clientOver(hanging())
    const stream = ai.streamText({ task: text, tier: 'fast', messages, signal: controller.signal })
    const reading = drain(stream.textStream).catch((e) => e)
    await new Promise((resolve) => setTimeout(resolve, 5))
    controller.abort()
    expect(await reading).toBeInstanceOf(AiAbortedError)
    await stream.result.catch(() => undefined)
    const span = await only()
    expect(span.attributes['error.type']).toBe('AiAbortedError')
    expect(span.attributes['tc96.ai.outcome']).toBe('error')
    expect(span.status.code).toBe(SpanStatusCode.ERROR)
    expect(events).toHaveLength(1)
  })

  test('ends with AiAbortedError when the signal is aborted before the call', async () => {
    const { ai, events } = clientOver(hanging())
    const stream = ai.streamText({ task: text, tier: 'fast', messages, signal: AbortSignal.abort() })
    await stream.result.catch(() => undefined)
    const span = await only()
    expect(span.attributes['error.type']).toBe('AiAbortedError')
    expect(events).toHaveLength(1)
  })

  test('ends with AiAbortedError when the consumer breaks out of the iteration', async () => {
    const { ai, events } = clientOver(hanging())
    const stream = ai.streamText({ task: text, tier: 'fast', messages })
    for await (const _chunk of stream.textStream) break
    await stream.result.catch(() => undefined)
    const span = await only()
    expect(span.attributes['error.type']).toBe('AiAbortedError')
    expect(span.attributes['tc96.ai.outcome']).toBe('error')
    expect(events).toHaveLength(1)
  })

  test('ends right away when the iterator is closed with return(), without waiting for the SDK', async () => {
    const { ai, events } = clientOver(hanging())
    const stream = ai.streamText({ task: text, tier: 'fast', messages })
    await stream.textStream[Symbol.asyncIterator]().return?.()
    expect(events).toHaveLength(1)
    expect((await only()).attributes['error.type']).toBe('AiAbortedError')
    await stream.result.catch(() => undefined)
    expect(await exported()).toHaveLength(1)
    expect(events).toHaveLength(1)
  })
})

describe('without a tracer provider', () => {
  beforeEach(() => {
    unregister()
    exporter.reset()
  })

  test('calls resolve and reject as before, export no span and carry no ids', async () => {
    const { ai, events } = withEvents({
      [object.id]: { object: { label: 'ok' } },
      [text.id]: { error: new Error('scripted') },
      [embedding.id]: { embeddings: [[1]] },
    })
    expect(await ai.generateObject({ task: object, tier: 'fast', schema, prompt: 'x' })).toMatchObject({
      object: { label: 'ok' },
    })
    const stream = ai.streamText({ task: text, tier: 'fast', messages })
    expect(await drain(stream.textStream).catch((e) => e)).toBeInstanceOf(Error)
    await stream.result.catch(() => undefined)
    await ai.embed({ task: embedding, values: ['x'], attributes: { userId: 'u1' } })
    expect(await exported()).toHaveLength(0)
    expect(events).toHaveLength(3)
    for (const event of events) {
      expect(event).not.toHaveProperty('traceId')
      expect(event).not.toHaveProperty('spanId')
    }
    expect(events[2]?.attributes).toEqual({ userId: 'u1' })
  })
})

describe('a failing exporter', () => {
  const throwing: SpanProcessor = {
    forceFlush: async () => undefined,
    onStart: () => undefined,
    onEnd: () => {
      throw new Error('exporter down')
    },
    shutdown: async () => undefined,
  }

  const throwingOnStart: SpanProcessor = {
    ...throwing,
    onStart: () => {
      throw new Error('processor down')
    },
    onEnd: () => undefined,
  }

  test.each([
    ['onEnd', throwing],
    ['onStart', throwingOnStart],
  ])('a processor throwing on %s does not fail the call, the stream or the event', async (_, processor) => {
    register(new TracerProvider({ spanProcessors: [processor] }))
    const { ai, events } = withEvents({
      [object.id]: { object: { label: 'ok' } },
      [text.id]: { text: 'a' },
      [embedding.id]: { embeddings: [[1]] },
    })
    expect(await ai.generateObject({ task: object, tier: 'fast', schema, prompt: 'x' })).toMatchObject({
      object: { label: 'ok' },
    })
    const stream = ai.streamText({ task: text, tier: 'fast', messages })
    await drain(stream.textStream)
    expect((await stream.result).text).toBe('a')
    await ai.embed({ task: embedding, values: ['x'] })
    expect(events.map((event) => event.outcome)).toEqual(['ok', 'ok', 'ok'])
  })
})

describe('generateWithTools span', () => {
  const chat = { id: 'legal.assistant.chat', version: 4 }
  const lookup = {
    description: 'Looks a record up',
    input: z.object({ cpf: z.string() }),
    execute: async () => ({ owner: 'maria@example.com' }),
  }

  beforeEach(() => {
    register()
    exporter.reset()
  })

  test('exports one CLIENT span ai.tools with operation chat, total usage and the tool call count', async () => {
    const { ai, events } = withEvents({
      [chat.id]: [
        {
          toolCalls: [
            { name: 'lookup', input: { cpf: CPF } },
            { name: 'lookup', input: { cpf: CPF } },
          ],
        },
        { text: 'done' },
      ],
    })
    await ai.generateWithTools({
      task: chat,
      tier: 'smart',
      messages,
      tools: { lookup },
      maxSteps: 4,
      attributes: { organizationId: '3', runId: '9' },
    })
    const span = await only()
    expect(span.name).toBe('ai.tools')
    expect(span.kind).toBe(SpanKind.CLIENT)
    expect(span.status.code).toBe(SpanStatusCode.UNSET)
    expect(span.attributes).toEqual({
      'gen_ai.operation.name': 'chat',
      'gen_ai.provider.name': 'tc96.mock',
      'gen_ai.request.model': 'claude-sonnet-5-5',
      'gen_ai.usage.input_tokens': 2,
      'gen_ai.usage.output_tokens': 2,
      'tc96.ai.task.id': chat.id,
      'tc96.ai.task.version': 4,
      'tc96.ai.tier': 'smart',
      'tc96.ai.outcome': 'ok',
      'tc96.ai.tool_calls': 2,
      'tc96.ai.attr.organizationId': '3',
      'tc96.ai.attr.runId': '9',
    })
    expect(events[0]).toMatchObject({
      kind: 'tools',
      attributes: { organizationId: '3', runId: '9' },
      traceId: span.spanContext().traceId,
      spanId: span.spanContext().spanId,
    })
  })

  test('a failure after a tool call ends the span in error with the calls and usage so far', async () => {
    const { ai } = withEvents({
      [chat.id]: [{ toolCalls: [{ name: 'lookup', input: { cpf: CPF } }] }, { error: new Error(`${PROMPT} ${CPF}`) }],
    })
    await ai
      .generateWithTools({ task: chat, tier: 'fast', messages, tools: { lookup }, maxSteps: 4 })
      .catch(() => undefined)
    const span = await only()
    expect(span.status.code).toBe(SpanStatusCode.ERROR)
    expect(span.attributes).toMatchObject({
      'tc96.ai.outcome': 'error',
      'error.type': 'Error',
      'tc96.ai.tool_calls': 1,
      'gen_ai.usage.input_tokens': 1,
    })
  })

  test('a call with no tool call still reports a count of 0', async () => {
    const { ai } = withEvents({ [chat.id]: { text: 'nothing to look up' } })
    await ai.generateWithTools({ task: chat, tier: 'fast', messages, tools: { lookup }, maxSteps: 4 })
    expect((await only()).attributes['tc96.ai.tool_calls']).toBe(0)
  })
})

describe('no content on spans, events or exceptions', () => {
  beforeEach(() => {
    register()
    exporter.reset()
  })

  test('a tool loop leaves no tool input, tool result, tool error or answer on a span or an event', async () => {
    const chat = { id: 'legal.assistant.chat', version: 1 }
    const failing = {
      description: 'Fails',
      input: z.object({ note: z.string() }),
      execute: async () => {
        throw new Error(`${PROMPT} ${CPF}`)
      },
    }
    const lookup = {
      description: 'Looks up',
      input: z.object({ note: z.string() }),
      execute: async () => ({ confidential: ANSWER, cpf: CPF }),
    }
    const { ai, events } = withEvents(
      {
        [chat.id]: [
          {
            toolCalls: [
              { name: 'lookup', input: { note: PROMPT } },
              { name: 'failing', input: { note: PROMPT } },
            ],
          },
          { text: `${ANSWER} ${CPF}` },
        ],
      },
      { maskIdentifiers: false },
    )
    const input = `${PROMPT} ${CPF}`
    await ai.generateWithTools({
      task: chat,
      tier: 'smart',
      system: input,
      messages: [{ role: 'user', content: input }],
      tools: { lookup, failing },
      maxSteps: 4,
      attributes: { organizationId: 'o1' },
    })
    const spans = await exported()
    expect(spans).toHaveLength(1)
    const everything = dump(spans, events)
    for (const secret of [PROMPT, ANSWER, CPF, '123456789', 'Fulano', 'rescisao'])
      expect(everything).not.toContain(secret)
    expect(everything).toContain('ai.tools')
  })

  const dump = (spans: ReadableSpan[], events: AiCallEvent[]) =>
    JSON.stringify({
      spans: spans.map((span) => ({
        name: span.name,
        kind: span.kind,
        attributes: span.attributes,
        events: span.events.map((event) => ({ name: event.name, attributes: event.attributes })),
        links: span.links,
        status: span.status,
        scope: span.instrumentationScope,
      })),
      events,
    })

  test('no exported span and no AiCallEvent holds the prompt, the answer or a CPF', async () => {
    const { ai, events } = withEvents(
      {
        [object.id]: [
          { object: { label: `${ANSWER} ${CPF}` } },
          { object: { label: `${ANSWER} ${CPF}`, extra: PROMPT } },
        ],
        [text.id]: { text: [ANSWER, ` ${CPF}`] },
        [embedding.id]: { embeddings: [[0.123456, 0.654321]] },
      },
      { maskIdentifiers: false },
    )
    const attributes = { organizationId: 'o1', userId: 'u1' }
    const input = `${PROMPT} ${CPF}`
    await ai.generateObject({ task: object, tier: 'fast', schema, system: input, prompt: input, attributes })
    await ai
      .generateObject({ task: object, tier: 'fast', schema: schema.strict(), prompt: input, attributes })
      .catch(() => undefined)
    const stream = ai.streamText({
      task: text,
      tier: 'smart',
      system: input,
      messages: [{ role: 'user', content: input }],
      attributes,
    })
    await drain(stream.textStream)
    await stream.result
    await ai.embed({ task: embedding, values: [input], attributes })
    const failed = await failingProvider(input)

    const spans = await exported()
    expect(spans.length).toBe(5)
    expect(events).toHaveLength(4)
    const everything = dump(spans, [...events, ...failed])
    for (const secret of [PROMPT, ANSWER, CPF, '123456789', '0.123456', 'Fulano', 'rescisao'])
      expect(everything).not.toContain(secret)
    expect(everything).toContain('AiProviderError')
  })

  test('a scripted error carrying content records only its name, on every kind of call', async () => {
    const secret = new Error(`${PROMPT} ${CPF}`)
    const { ai, events } = withEvents({
      [object.id]: { error: secret },
      [text.id]: { error: secret },
      [embedding.id]: { error: secret },
    })
    await ai.generateObject({ task: object, tier: 'fast', schema, prompt: 'x' }).catch(() => undefined)
    const stream = ai.streamText({ task: text, tier: 'fast', messages })
    await drain(stream.textStream).catch(() => undefined)
    await stream.result.catch(() => undefined)
    await ai.embed({ task: embedding, values: ['x'] }).catch(() => undefined)

    const spans = await exported()
    expect(spans.length).toBe(3)
    const everything = dump(spans, events)
    for (const leak of [PROMPT, CPF]) expect(everything).not.toContain(leak)
  })

  const failingProvider = async (input: string) => {
    const failure = new APICallError({
      message: `overloaded ${input}`,
      url: 'https://api.anthropic.com/v1/messages',
      requestBodyValues: { prompt: input },
      statusCode: 500,
      responseBody: `echo ${input} ${ANSWER}`,
      isRetryable: true,
    })
    const { ai, events } = clientOver(
      new MockLanguageModelV4({
        doGenerate: async () => {
          throw failure
        },
      }),
    )
    await ai.generateObject({ task: object, tier: 'fast', schema, prompt: input }).catch(() => undefined)
    return events
  }
})

function clientOver(
  language: MockLanguageModelV4,
  config: { embeddingModel?: string | undefined } = { embeddingModel: 'embed-test' },
) {
  const events: AiCallEvent[] = []
  const resolver: ModelResolver = {
    provider: 'test',
    language: () => language,
    embedding: () => {
      throw new Error('no embedding model in this helper')
    },
  }
  const ai: AiClient = createAiClient(resolver, {
    apiKey: 'k',
    models: { fast: 'haiku-test', smart: 'sonnet-test' },
    ...(config.embeddingModel ? { embeddings: { apiKey: 'k', model: config.embeddingModel } } : {}),
    onFinish: (event) => events.push(event),
  })
  return { ai, events }
}
