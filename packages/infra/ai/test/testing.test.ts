import { describe, expect, test } from 'bun:test'
import { z } from 'zod'
import { AiOutputError, AiProviderError } from '../src/errors'
import { createMockAi } from '../src/testing'
import type { AiCallEvent } from '../src/types'

const classify = { id: 'legal.publication.classify', version: 1 }
const draft = { id: 'legal.petition.draft', version: 2 }
const embedTask = { id: 'search.embed', version: 1 }
const schema = z.object({ label: z.string() })

const read = async (stream: AsyncIterable<string>) => {
  const chunks: string[] = []
  for await (const chunk of stream) chunks.push(chunk)
  return chunks
}

describe('createMockAi', () => {
  test('answers an object from the script and validates it with the schema', async () => {
    const ai = createMockAi({ [classify.id]: { object: { label: 'urgent' } } })
    const result = await ai.generateObject({ task: classify, tier: 'fast', schema, prompt: 'x' })
    expect(result.object).toEqual({ label: 'urgent' })
    expect(result.model).toBe('claude-haiku-5-5')
  })

  test('rejects a scripted object that fails the schema with AiOutputError', async () => {
    const ai = createMockAi({ [classify.id]: { object: { label: 42 } } })
    expect(
      await ai.generateObject({ task: classify, tier: 'fast', schema, prompt: 'x' }).catch((e) => e),
    ).toBeInstanceOf(AiOutputError)
  })

  test('accepts text holding JSON as the answer of an object call', async () => {
    const ai = createMockAi({ [classify.id]: { text: '{"label":"routine"}' } })
    expect((await ai.generateObject({ task: classify, tier: 'fast', schema, prompt: 'x' })).object.label).toBe(
      'routine',
    )
  })

  test('streams the scripted text chunks', async () => {
    const ai = createMockAi({ [draft.id]: { text: ['Prezado ', 'Dr. ', 'Silva'] } })
    const { textStream, result } = ai.streamText({
      task: draft,
      tier: 'smart',
      messages: [{ role: 'user', content: 'x' }],
    })
    expect(await read(textStream)).toEqual(['Prezado ', 'Dr. ', 'Silva'])
    expect((await result).text).toBe('Prezado Dr. Silva')
  })

  test('answers embeddings from the script', async () => {
    const ai = createMockAi({
      [embedTask.id]: {
        embeddings: [
          [1, 0],
          [0, 1],
        ],
      },
    })
    const result = await ai.embed({ task: embedTask, values: ['a', 'b'] })
    expect(result.embeddings).toEqual([
      [1, 0],
      [0, 1],
    ])
    expect(result.model).toBe('mock-embedding')
  })

  test('consumes an array in order and repeats its last item', async () => {
    const ai = createMockAi({ [classify.id]: [{ object: { label: 'a' } }, { object: { label: 'b' } }] })
    const labels: string[] = []
    for (let i = 0; i < 4; i++)
      labels.push((await ai.generateObject({ task: classify, tier: 'fast', schema, prompt: 'x' })).object.label)
    expect(labels).toEqual(['a', 'b', 'b', 'b'])
  })

  test('keeps the script position per instance', async () => {
    const script = { [classify.id]: [{ object: { label: 'a' } }, { object: { label: 'b' } }] }
    const first = createMockAi(script)
    await first.generateObject({ task: classify, tier: 'fast', schema, prompt: 'x' })
    const second = createMockAi(script)
    expect((await second.generateObject({ task: classify, tier: 'fast', schema, prompt: 'x' })).object.label).toBe('a')
  })

  test('throws the scripted error instance for that task id, on every kind of call', async () => {
    const failure = new AiProviderError(classify, { retryable: true, status: 503 })
    const plain = new RangeError('scripted')
    const ai = createMockAi({
      [classify.id]: { error: failure },
      [draft.id]: { error: plain },
      [embedTask.id]: { error: plain },
    })
    expect(await ai.generateObject({ task: classify, tier: 'fast', schema, prompt: 'x' }).catch((e) => e)).toBe(failure)

    const { textStream, result } = ai.streamText({
      task: draft,
      tier: 'smart',
      messages: [{ role: 'user', content: 'x' }],
    })
    expect(await read(textStream).catch((e) => e)).toBe(plain)
    expect(await result.catch((e) => e)).toBe(plain)

    expect(await ai.embed({ task: embedTask, values: ['x'] }).catch((e) => e)).toBe(plain)
  })

  test('rejects a task id with no script, on every kind of call', async () => {
    const ai = createMockAi({})
    const object = await ai.generateObject({ task: classify, tier: 'fast', schema, prompt: 'x' }).catch((e) => e)
    expect(object.message).toBe('No mock answer for legal.publication.classify')
    const { result } = ai.streamText({ task: draft, tier: 'smart', messages: [{ role: 'user', content: 'x' }] })
    expect((await result.catch((e) => e)).message).toBe('No mock answer for legal.petition.draft')
    expect((await ai.embed({ task: embedTask, values: ['x'] }).catch((e) => e)).message).toBe(
      'No mock answer for search.embed',
    )
  })

  test('records every call with its masked input and restores the answer', async () => {
    const ai = createMockAi({
      [classify.id]: { object: { label: 'tel [PHONE_1]' } },
      [draft.id]: { text: ['Escreva a [EMA', 'IL_1]'] },
      [embedTask.id]: { embeddings: [[0.5]] },
    })
    const object = await ai.generateObject({
      task: classify,
      tier: 'fast',
      schema,
      system: 'OAB/CE 12345',
      prompt: 'tel (85) 99999-8888 e CPF 123.456.789-09',
    })
    expect(object.object.label).toBe('tel (85) 99999-8888')

    const { textStream } = ai.streamText({
      task: draft,
      tier: 'smart',
      messages: [{ role: 'user', content: 'para maria@x.com' }],
    })
    expect((await read(textStream)).join('')).toBe('Escreva a maria@x.com')
    await ai.embed({ task: embedTask, values: ['Maria 123.456.789-09'] })

    expect(ai.calls).toEqual([
      {
        task: classify,
        tier: 'fast',
        kind: 'object',
        system: '[OAB_1]',
        prompt: 'tel [PHONE_1] e CPF [CPF_1]',
      },
      { task: draft, tier: 'smart', kind: 'text', messages: [{ role: 'user', content: 'para [EMAIL_1]' }] },
      { task: embedTask, tier: 'embedding', kind: 'embed', values: ['Maria [CPF_1]'] },
    ])
  })

  test('sends the input unmasked and records it as is when masking is off', async () => {
    const ai = createMockAi({ [classify.id]: { object: { label: 'x' } } }, { maskIdentifiers: false })
    await ai.generateObject({ task: classify, tier: 'fast', schema, prompt: 'maria@x.com' })
    expect(ai.calls[0]?.prompt).toBe('maria@x.com')
  })

  test('fires onFinish once per call, also on error, through the client path', async () => {
    const events: AiCallEvent[] = []
    const ai = createMockAi(
      { [classify.id]: { object: { label: 'ok' } }, [draft.id]: { error: new Error('scripted') } },
      { onFinish: (event) => events.push(event) },
    )
    await ai.generateObject({ task: classify, tier: 'fast', schema, prompt: 'x' })
    await read(
      ai.streamText({ task: draft, tier: 'smart', messages: [{ role: 'user', content: 'x' }] }).textStream,
    ).catch(() => undefined)
    expect(events.map((event) => [event.task.id, event.outcome, event.errorName])).toEqual([
      [classify.id, 'ok', undefined],
      [draft.id, 'error', 'Error'],
    ])
  })

  test('uses the configured models and embedding model', async () => {
    const ai = createMockAi(
      { [classify.id]: { object: { label: 'x' } }, [embedTask.id]: { embeddings: [[1]] } },
      { models: { smart: 'custom-smart' }, embeddingModel: 'custom-embed' },
    )
    expect((await ai.generateObject({ task: classify, tier: 'smart', schema, prompt: 'x' })).model).toBe('custom-smart')
    expect((await ai.generateObject({ task: classify, tier: 'fast', schema, prompt: 'x' })).model).toBe(
      'claude-haiku-5-5',
    )
    expect((await ai.embed({ task: embedTask, values: ['x'] })).model).toBe('custom-embed')
  })
})
