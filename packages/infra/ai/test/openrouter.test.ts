import { describe, expect, test } from 'bun:test'
import { createAi } from '../src/client'
import { AiConfigError, AiProviderError } from '../src/errors'
import { OPENROUTER_EMBEDDINGS_URL } from '../src/openrouter'
import type { AiCallEvent, AiConfig } from '../src/types'

const task = { id: 'knowledge.embed_document', version: 1 }
const models = { fast: 'f', smart: 's' }
const MODEL = 'qwen/qwen3-embedding-8b'

type Sent = { url: string; init: RequestInit; body: Record<string, unknown> }

const answering = (body: unknown, status = 200) => {
  const sent: Sent[] = []
  const fetch = async (url: string, init: RequestInit) => {
    sent.push({ url, init, body: JSON.parse(String(init.body)) })
    return new Response(JSON.stringify(body), { status })
  }
  return { sent, fetch }
}

const vectors = { data: [{ index: 0, embedding: [0.1, 0.2] }], usage: { prompt_tokens: 7 } }

const clientOver = (
  fetch: (url: string, init: RequestInit) => Promise<Response>,
  embeddings: Partial<NonNullable<AiConfig['embeddings']>> = {},
  config: Partial<AiConfig> = {},
) => {
  const events: AiCallEvent[] = []
  const ai = createAi({
    apiKey: 'sk-ant-test',
    models,
    embeddings: { apiKey: 'or-test', model: MODEL, fetch, ...embeddings },
    onFinish: (event) => events.push(event),
    ...config,
  })
  return { ai, events }
}

describe('OpenRouter embeddings', () => {
  test('posts the model, the values and provider.zdr with only to the OpenRouter endpoint', async () => {
    const { sent, fetch } = answering(vectors)
    const { ai } = clientOver(fetch, { providerOnly: ['deepinfra'] })
    const result = await ai.embed({ task, values: ['texto da publicação'] })
    expect(sent).toHaveLength(1)
    expect(sent[0]?.url).toBe(OPENROUTER_EMBEDDINGS_URL)
    expect(sent[0]?.init.method).toBe('POST')
    expect(sent[0]?.init.headers).toEqual({ authorization: 'Bearer or-test', 'content-type': 'application/json' })
    expect(sent[0]?.body).toEqual({
      model: MODEL,
      input: ['texto da publicação'],
      encoding_format: 'float',
      provider: { zdr: true, only: ['deepinfra'] },
    })
    expect(result).toEqual({ embeddings: [[0.1, 0.2]], usage: { tokens: 7 }, model: MODEL })
  })

  test('sends provider.zdr alone when providerOnly is not set', async () => {
    const { sent, fetch } = answering(vectors)
    await clientOver(fetch).ai.embed({ task, values: ['x'] })
    expect(sent[0]?.body.provider).toEqual({ zdr: true })
  })

  test('puts the answers back in the order of the values, whatever order they arrive in', async () => {
    const { fetch } = answering({
      data: [
        { index: 1, embedding: [2] },
        { index: 0, embedding: [1] },
      ],
    })
    const result = await clientOver(fetch).ai.embed({ task, values: ['a', 'b'] })
    expect(result.embeddings).toEqual([[1], [2]])
    expect(result.usage).toEqual({ tokens: 0 })
  })

  test('masks the identifiers in the values the transport receives', async () => {
    const { sent, fetch } = answering(vectors)
    await clientOver(fetch).ai.embed({ task, values: ['Maria, CPF 123.456.789-09'] })
    expect(sent[0]?.body.input).toEqual(['Maria, CPF [CPF_1]'])
    expect(JSON.stringify(sent[0]?.body)).not.toContain('123.456.789-09')
  })

  test('sends the values unmasked with maskIdentifiers: false', async () => {
    const { sent, fetch } = answering(vectors)
    await clientOver(fetch, {}, { maskIdentifiers: false }).ai.embed({ task, values: ['Maria, CPF 123.456.789-09'] })
    expect(sent[0]?.body.input).toEqual(['Maria, CPF 123.456.789-09'])
  })

  test('reports the embedding tier, the model and the tokens', async () => {
    const { fetch } = answering(vectors)
    const { ai, events } = clientOver(fetch)
    await ai.embed({ task, values: ['x'] })
    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({ task, tier: 'embedding', kind: 'embed', model: MODEL, outcome: 'ok' })
    expect(events[0]?.usage).toEqual({ inputTokens: 7, outputTokens: 0 })
  })

  test('throws AiConfigError without embeddings and sends nothing', async () => {
    const events: AiCallEvent[] = []
    const ai = createAi({ apiKey: 'sk-ant-test', models, onFinish: (event) => events.push(event) })
    const error = await ai.embed({ task, values: ['x'] }).catch((e) => e)
    expect(error).toBeInstanceOf(AiConfigError)
    expect(events[0]).toMatchObject({ tier: 'embedding', outcome: 'error', errorName: 'AiConfigError' })
  })

  test('an HTTP error reaches the caller as AiProviderError without the answer body', async () => {
    const { fetch } = answering({ error: { message: 'secret-body-text' } }, 429)
    const { ai, events } = clientOver(fetch)
    const error = await ai.embed({ task, values: ['texto sigiloso'] }).catch((e) => e)
    expect(error).toBeInstanceOf(AiProviderError)
    expect(error).toMatchObject({ status: 429, retryable: true })
    expect(JSON.stringify(error)).not.toContain('secret-body-text')
    expect(error.message).not.toContain('texto sigiloso')
    expect(events[0]).toMatchObject({ outcome: 'error', errorName: 'AiProviderError' })
  })

  test('a transport failure reaches the caller as AiProviderError', async () => {
    const { ai } = clientOver(async () => {
      throw new TypeError('fetch failed')
    })
    expect(await ai.embed({ task, values: ['x'] }).catch((e) => e)).toBeInstanceOf(AiProviderError)
  })

  test('an answer with the wrong number of vectors or a wrong shape is a provider error', async () => {
    const wrongCount = answering({ data: [] })
    expect(
      await clientOver(wrongCount.fetch)
        .ai.embed({ task, values: ['x'] })
        .catch((e) => e),
    ).toBeInstanceOf(AiProviderError)
    const wrongShape = answering({ data: [{ index: 0 }] })
    expect(
      await clientOver(wrongShape.fetch)
        .ai.embed({ task, values: ['x'] })
        .catch((e) => e),
    ).toBeInstanceOf(AiProviderError)
  })
})
