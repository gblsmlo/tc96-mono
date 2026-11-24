import { MockEmbeddingModelV4, MockLanguageModelV4, convertArrayToReadableStream } from 'ai/test'
import { type ModelCall, createAiClient } from './client'
import { type AiClient, type AiConfig, DEFAULT_AI_MODELS } from './types'

export type MockToolCall = { name: string; input?: unknown }

/** In a tool loop each answer is one model step: tool calls first, then the text or object that ends it. */
export type MockAnswer =
  | { toolCalls: MockToolCall[] }
  | { object: unknown }
  | { text: string | string[] }
  | { embeddings: number[][] }
  | { error: Error }

export type MockScript = Record<string, MockAnswer | MockAnswer[]>

export type MockCall = ModelCall

export type MockOptions = Partial<Pick<AiConfig, 'maskIdentifiers' | 'onFinish'>> & {
  embeddingModel?: string
  models?: Partial<AiConfig['models']>
}

type StreamPart =
  Awaited<ReturnType<MockLanguageModelV4['doStream']>>['stream'] extends ReadableStream<infer P> ? P : never

const USAGE = {
  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 1, text: 1, reasoning: 0 },
}
const STOP = { unified: 'stop' as const, raw: undefined }
const TOOL_CALLS = { unified: 'tool-calls' as const, raw: undefined }

type TextAnswer = Exclude<MockAnswer, { error: Error } | { embeddings: number[][] } | { toolCalls: MockToolCall[] }>

const chunksOf = (answer: TextAnswer): string[] => {
  if ('object' in answer) return [JSON.stringify(answer.object)]
  return Array.isArray(answer.text) ? answer.text : [answer.text]
}

/** Answers from the script by task id through the client's own path, never a model; `calls` holds the masked input. */
export const createMockAi = (script: MockScript, options: MockOptions = {}): AiClient & { calls: MockCall[] } => {
  const calls: MockCall[] = []
  let toolCallCount = 0
  const used = new Map<string, number>()
  const thrown = new WeakSet<object>()

  const fail = (error: Error): Error => {
    thrown.add(error)
    return error
  }

  const next = (taskId: string): MockAnswer => {
    const entry = script[taskId]
    if (entry === undefined) throw fail(new Error(`No mock answer for ${taskId}`))
    const answers = Array.isArray(entry) ? entry : [entry]
    const index = used.get(taskId) ?? 0
    used.set(taskId, index + 1)
    const answer = answers[Math.min(index, answers.length - 1)]
    if (answer === undefined) throw fail(new Error(`No mock answer for ${taskId}`))
    return answer
  }

  const client = createAiClient(
    {
      provider: 'tc96.mock',
      language: (modelId, task, resolveOptions) => {
        const inLoop = resolveOptions?.tools === true
        const single = inLoop ? undefined : next(task.id)
        const answerFor = (): TextAnswer | { toolCalls: MockToolCall[] } => {
          const answer = single ?? next(task.id)
          if ('error' in answer) throw fail(answer.error)
          if ('embeddings' in answer) throw fail(new Error(`Mock answer for ${task.id} is embeddings, not text`))
          if ('toolCalls' in answer && !inLoop)
            throw fail(new Error(`Mock answer for ${task.id} is tool calls, outside generateWithTools`))
          return answer
        }
        return new MockLanguageModelV4({
          modelId,
          doGenerate: async () => {
            const answer = answerFor()
            if ('toolCalls' in answer)
              return {
                content: answer.toolCalls.map(({ name, input }) => ({
                  type: 'tool-call' as const,
                  toolCallId: `mock-call-${++toolCallCount}`,
                  toolName: name,
                  input: JSON.stringify(input ?? {}),
                })),
                finishReason: TOOL_CALLS,
                usage: USAGE,
                warnings: [],
              }
            return {
              content: [{ type: 'text' as const, text: chunksOf(answer).join('') }],
              finishReason: STOP,
              usage: USAGE,
              warnings: [],
            }
          },
          doStream: async () => {
            const answer = answerFor()
            if ('toolCalls' in answer) throw fail(new Error(`Mock answer for ${task.id} is tool calls, not a stream`))
            const parts = [
              { type: 'stream-start', warnings: [] },
              { type: 'text-start', id: 'mock' },
              ...chunksOf(answer).map((delta) => ({ type: 'text-delta', id: 'mock', delta })),
              { type: 'text-end', id: 'mock' },
              { type: 'finish', finishReason: STOP, usage: USAGE },
            ]
            return { stream: convertArrayToReadableStream(parts as StreamPart[]) }
          },
        })
      },
      embedding: (modelId, task) => {
        const answer = next(task.id)
        return new MockEmbeddingModelV4({
          modelId,
          maxEmbeddingsPerCall: null,
          doEmbed: async ({ values }) => {
            if ('error' in answer) throw fail(answer.error)
            if (!('embeddings' in answer)) throw fail(new Error(`Mock answer for ${task.id} has no embeddings`))
            return {
              embeddings: answer.embeddings,
              usage: { tokens: values.reduce((sum, value) => sum + Math.ceil(value.length / 4), 0) },
              warnings: [],
            }
          },
        })
      },
    },
    {
      apiKey: 'mock',
      models: { ...DEFAULT_AI_MODELS, ...options.models },
      embeddings: { apiKey: 'mock', model: options.embeddingModel ?? 'mock-embedding' },
      ...(options.maskIdentifiers === undefined ? {} : { maskIdentifiers: options.maskIdentifiers }),
      ...(options.onFinish ? { onFinish: options.onFinish } : {}),
    },
    {
      record: (call) => calls.push(call),
      passThrough: (error) => typeof error === 'object' && error !== null && thrown.has(error),
    },
  )

  return { ...client, calls }
}
