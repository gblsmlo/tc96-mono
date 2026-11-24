import { describe, expect, test } from 'bun:test'
import { z } from 'zod'
import { AiAbortedError, AiConfigError, AiOutputError, AiProviderError } from '../src/errors'
import { type MockAnswer, createMockAi } from '../src/testing'
import type { AiCallEvent, AiToolDefinition } from '../src/types'

const task = { id: 'legal.assistant.chat', version: 2 }
const CPF = '123.456.789-09'
const OTHER_CPF = '987.654.321-00'

const setup = (script: MockAnswer | MockAnswer[], options: Parameters<typeof createMockAi>[1] = {}) => {
  const events: AiCallEvent[] = []
  const ai = createMockAi({ [task.id]: script }, { ...options, onFinish: (event) => events.push(event) })
  return { ai, events }
}

const spy = (result: unknown = { ok: true }, input: z.ZodType = z.object({})) => {
  const seen: { input: unknown; signal: AbortSignal | undefined }[] = []
  const definition: AiToolDefinition = {
    description: 'A tool',
    input,
    execute: async (value, { signal }) => {
      seen.push({ input: value, signal })
      return result
    },
  }
  return { definition, seen }
}

const user = (content: string) => [{ role: 'user' as const, content }]

describe('generateWithTools', () => {
  test('runs the scripted tool then returns the final text, with the calls, total usage and model', async () => {
    const lookup = spy({ open: 3 })
    const { ai, events } = setup([{ toolCalls: [{ name: 'lookup', input: {} }] }, { text: 'Three open tasks' }])
    const result = await ai.generateWithTools({
      task,
      tier: 'fast',
      messages: user('How many?'),
      tools: { lookup: lookup.definition },
      maxSteps: 5,
      attributes: { runId: '7' },
    })
    expect(result).toEqual({
      text: 'Three open tasks',
      toolCalls: [{ name: 'lookup', ok: true }],
      usage: { inputTokens: 2, outputTokens: 2 },
      model: 'claude-haiku-5-5',
    })
    expect(lookup.seen).toHaveLength(1)
    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({
      kind: 'tools',
      tier: 'fast',
      outcome: 'ok',
      task,
      usage: { inputTokens: 2, outputTokens: 2 },
      attributes: { runId: '7' },
    })
  })

  test('masks the system, the messages and the tool results, and restores the tool input and the answer', async () => {
    const lookup = spy(
      { owner: 'maria@example.com', note: `second ${OTHER_CPF}`, count: 11 },
      z.object({ cpf: z.string().length(14) }),
    )
    const { ai } = setup([
      { toolCalls: [{ name: 'lookup', input: { cpf: '[CPF_1]' } }] },
      { text: 'Owner [EMAIL_2], also [CPF_2] and [CPF_1] for [EMAIL_1]' },
    ])

    const result = await ai.generateWithTools({
      task,
      tier: 'smart',
      system: `Client CPF ${CPF}`,
      messages: user('Write to ana@example.com'),
      tools: { lookup: lookup.definition },
      maxSteps: 5,
    })

    expect(ai.calls[0]).toMatchObject({ kind: 'tools', system: 'Client CPF [CPF_1]' })
    expect(ai.calls[0]?.messages).toEqual([{ role: 'user', content: 'Write to [EMAIL_1]' }])
    expect(ai.calls[0]?.toolResults).toEqual([{ owner: '[EMAIL_2]', note: 'second [CPF_2]', count: 11 }])
    expect(lookup.seen[0]?.input).toEqual({ cpf: CPF })
    expect(result.text).toBe(`Owner maria@example.com, also ${OTHER_CPF} and ${CPF} for ana@example.com`)
    const sent = JSON.stringify(ai.calls)
    for (const raw of ['example.com', CPF, OTHER_CPF]) expect(sent).not.toContain(raw)
  })

  test('sends the raw text when the mask is off', async () => {
    const lookup = spy({ owner: 'maria@example.com' })
    const { ai } = setup([{ toolCalls: [{ name: 'lookup' }] }, { text: 'done' }], { maskIdentifiers: false })
    await ai.generateWithTools({
      task,
      tier: 'fast',
      system: `CPF ${CPF}`,
      messages: user('x'),
      tools: { lookup: lookup.definition },
      maxSteps: 3,
    })
    expect(ai.calls[0]?.system).toBe(`CPF ${CPF}`)
    expect(ai.calls[0]?.toolResults).toEqual([{ owner: 'maria@example.com' }])
  })

  test('a tool that throws answers { error: name } to the model, counts as not ok and the loop goes on', async () => {
    const failing: AiToolDefinition = {
      description: 'Fails',
      input: z.object({}),
      execute: async () => {
        throw new TypeError(`database says ${CPF}`)
      },
    }
    const fine = spy({ ok: true })
    const { ai, events } = setup([
      { toolCalls: [{ name: 'failing' }, { name: 'fine' }] },
      { toolCalls: [{ name: 'failing' }] },
      { text: 'Recovered' },
    ])
    const result = await ai.generateWithTools({
      task,
      tier: 'fast',
      messages: user('go'),
      tools: { failing, fine: fine.definition },
      maxSteps: 5,
    })
    expect(result.text).toBe('Recovered')
    expect(result.toolCalls).toEqual([
      { name: 'failing', ok: false },
      { name: 'fine', ok: true },
      { name: 'failing', ok: false },
    ])
    expect(ai.calls[0]?.toolResults).toEqual([{ error: 'TypeError' }, { ok: true }, { error: 'TypeError' }])
    expect(JSON.stringify(ai.calls)).not.toContain('database says')
    expect(events[0]?.outcome).toBe('ok')
  })

  test('an input that fails the schema after the restore is refused without running the tool', async () => {
    const strict = spy({ ok: true }, z.object({ id: z.number() }))
    const { ai } = setup([{ toolCalls: [{ name: 'strict', input: { id: 'seven' } }] }, { text: 'sorry' }])
    const result = await ai.generateWithTools({
      task,
      tier: 'fast',
      messages: user('go'),
      tools: { strict: strict.definition },
      maxSteps: 3,
    })
    expect(strict.seen).toHaveLength(0)
    expect(result.toolCalls).toEqual([{ name: 'strict', ok: false }])
    expect(ai.calls[0]?.toolResults).toEqual([{ error: 'InvalidToolInput' }])
  })

  test('a call to a tool that does not exist counts as not ok', async () => {
    const { ai } = setup([{ toolCalls: [{ name: 'ghost' }] }, { text: 'ok' }])
    const result = await ai.generateWithTools({ task, tier: 'fast', messages: user('go'), tools: {}, maxSteps: 3 })
    expect(result.toolCalls).toEqual([{ name: 'ghost', ok: false }])
    expect(result.text).toBe('ok')
  })

  test('stops after maxSteps model steps while the model keeps calling tools', async () => {
    const loop = spy({ again: true })
    const { ai, events } = setup({ toolCalls: [{ name: 'loop' }] })
    const result = await ai.generateWithTools({
      task,
      tier: 'fast',
      messages: user('go'),
      tools: { loop: loop.definition },
      maxSteps: 3,
    })
    expect(loop.seen).toHaveLength(3)
    expect(result.toolCalls).toHaveLength(3)
    expect(result.text).toBe('')
    expect(result.usage).toEqual({ inputTokens: 3, outputTokens: 3 })
    expect(events[0]?.outcome).toBe('ok')
  })

  test('rejects a maxSteps that is not a positive integer as a config error, with an event', async () => {
    const { ai, events } = setup({ text: 'x' })
    for (const maxSteps of [0, -1, 1.5, Number.NaN])
      await expect(
        ai.generateWithTools({ task, tier: 'fast', messages: user('go'), tools: {}, maxSteps }),
      ).rejects.toBeInstanceOf(AiConfigError)
    expect(events).toHaveLength(4)
  })

  describe('with an output schema', () => {
    const output = z.object({ cpf: z.string().length(14), total: z.number() })

    test('validates the object after the restore, so a masked value can pass a strict schema', async () => {
      const lookup = spy({ ok: true })
      const { ai } = setup([{ toolCalls: [{ name: 'lookup' }] }, { object: { cpf: '[CPF_1]', total: 4 } }])
      const result = await ai.generateWithTools({
        task,
        tier: 'smart',
        system: `CPF ${CPF}`,
        messages: user('go'),
        tools: { lookup: lookup.definition },
        maxSteps: 4,
        output,
      })
      expect(result.object).toEqual({ cpf: CPF, total: 4 })
      expect(result.text).toBe(JSON.stringify({ cpf: CPF, total: 4 }))
      expect(result.toolCalls).toEqual([{ name: 'lookup', ok: true }])
    })

    test('an object that fails the schema throws AiOutputError with codes and paths only, and ends the span', async () => {
      const { ai, events } = setup([
        { toolCalls: [{ name: 'lookup' }] },
        { object: { cpf: `${CPF}-secret`, total: 'many' } },
      ])
      const lookup = spy()
      const error = await ai
        .generateWithTools({
          task,
          tier: 'smart',
          messages: user('go'),
          tools: { lookup: lookup.definition },
          maxSteps: 4,
          output,
        })
        .catch((caught: unknown) => caught)
      expect(error).toBeInstanceOf(AiOutputError)
      const issues = (error as AiOutputError).issues
      expect(issues.map(({ code, path }) => ({ code, path }))).toEqual([
        { code: 'too_big', path: ['cpf'] },
        { code: 'invalid_type', path: ['total'] },
      ])
      expect(JSON.stringify(error)).not.toContain('secret')
      expect(events[0]).toMatchObject({ kind: 'tools', outcome: 'error', errorName: 'AiOutputError' })
    })

    test('a loop cut by maxSteps before the object exists is an AiOutputError', async () => {
      const lookup = spy()
      const { ai } = setup({ toolCalls: [{ name: 'lookup' }] })
      await expect(
        ai.generateWithTools({
          task,
          tier: 'fast',
          messages: user('go'),
          tools: { lookup: lookup.definition },
          maxSteps: 2,
          output,
        }),
      ).rejects.toBeInstanceOf(AiOutputError)
    })
  })

  describe('errors and abort', () => {
    test('a scripted error in a later step is rethrown as is, with the usage so far on the event', async () => {
      const boom = new AiProviderError(task, { retryable: true, status: 529 })
      const lookup = spy()
      const { ai, events } = setup([{ toolCalls: [{ name: 'lookup' }] }, { error: boom }])
      await expect(
        ai.generateWithTools({
          task,
          tier: 'fast',
          messages: user('go'),
          tools: { lookup: lookup.definition },
          maxSteps: 4,
        }),
      ).rejects.toBe(boom)
      expect(events[0]).toMatchObject({ outcome: 'error', errorName: 'AiProviderError', usage: { inputTokens: 1 } })
    })

    test('a signal aborted before the call throws AiAbortedError and runs no tool', async () => {
      const lookup = spy()
      const { ai, events } = setup([{ toolCalls: [{ name: 'lookup' }] }, { text: 'x' }])
      const controller = new AbortController()
      controller.abort()
      await expect(
        ai.generateWithTools({
          task,
          tier: 'fast',
          messages: user('go'),
          tools: { lookup: lookup.definition },
          maxSteps: 4,
          signal: controller.signal,
        }),
      ).rejects.toBeInstanceOf(AiAbortedError)
      expect(lookup.seen).toHaveLength(0)
      expect(events[0]).toMatchObject({ outcome: 'error', errorName: 'AiAbortedError' })
    })

    test('a signal aborted while a tool runs reaches the tool and stops before the next model step', async () => {
      const controller = new AbortController()
      const seen: (AbortSignal | undefined)[] = []
      const slow: AiToolDefinition = {
        description: 'Slow',
        input: z.object({}),
        execute: async (_input, { signal }) => {
          seen.push(signal)
          controller.abort()
          return { done: true }
        },
      }
      const { ai, events } = setup([{ toolCalls: [{ name: 'slow' }] }, { text: 'never read' }])
      await expect(
        ai.generateWithTools({
          task,
          tier: 'fast',
          messages: user('go'),
          tools: { slow },
          maxSteps: 4,
          signal: controller.signal,
        }),
      ).rejects.toBeInstanceOf(AiAbortedError)
      expect(seen[0]?.aborted).toBe(true)
      expect(events[0]).toMatchObject({ outcome: 'error', errorName: 'AiAbortedError', usage: { inputTokens: 1 } })
    })
  })
})

describe('the mock', () => {
  test('refuses a tool-call answer outside generateWithTools', async () => {
    const { ai } = setup({ toolCalls: [{ name: 'lookup' }] })
    await expect(ai.generateObject({ task, tier: 'fast', schema: z.object({}), prompt: 'x' })).rejects.toThrow(
      'outside generateWithTools',
    )
  })

  test('refuses an embeddings answer and a task with no script inside a tool loop', async () => {
    const { ai } = setup({ embeddings: [[1]] })
    await expect(
      ai.generateWithTools({ task, tier: 'fast', messages: user('go'), tools: {}, maxSteps: 2 }),
    ).rejects.toThrow('is embeddings')
    await expect(
      ai.generateWithTools({
        task: { id: 'other', version: 1 },
        tier: 'fast',
        messages: user('go'),
        tools: {},
        maxSteps: 2,
      }),
    ).rejects.toThrow('No mock answer for other')
  })
})
