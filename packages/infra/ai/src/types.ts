import type { z } from 'zod'

export type AiTier = 'fast' | 'smart'

export type AiTask = { id: string; version: number }

export type AiUsage = { inputTokens: number; outputTokens: number }

export type AiMessage = { role: 'user' | 'assistant'; content: string }

export type AiCallEvent = {
  task: AiTask
  tier: AiTier | 'embedding'
  model: string
  kind: 'object' | 'text' | 'embed' | 'tools'
  usage: AiUsage
  durationMs: number
  outcome: 'ok' | 'error'
  errorName?: string
  attributes?: Record<string, string>
  traceId?: string
  spanId?: string
}

export type AiEmbeddingsConfig = {
  apiKey: string
  model: string
  providerOnly?: readonly string[]
  fetch?: (url: string, init: RequestInit) => Promise<Response>
}

export type AiConfig = {
  apiKey: string
  models: { fast: string; smart: string }
  embeddings?: AiEmbeddingsConfig
  maskIdentifiers?: boolean
  onFinish?: (event: AiCallEvent) => void
}

export type OptionalAiConfig = Omit<AiConfig, 'apiKey' | 'models'> & {
  apiKey?: string | undefined
  models?: Partial<AiConfig['models']>
}

export const DEFAULT_AI_MODELS = { fast: 'claude-haiku-5-5', smart: 'claude-sonnet-5-5' } as const

export type AiTextResult = { text: string; usage: AiUsage; model: string }

export type AiToolDefinition = {
  description: string
  input: z.ZodType
  execute(input: never, options: { signal?: AbortSignal }): Promise<unknown>
}

export type AiToolCall = { name: string; ok: boolean }

export type AiToolsResult<S extends z.ZodType> = {
  text: string
  object?: z.infer<S>
  toolCalls: AiToolCall[]
  usage: AiUsage
  model: string
}

export type AiClient = {
  generateObject<S extends z.ZodType>(input: {
    task: AiTask
    tier: AiTier
    schema: S
    system?: string
    prompt: string
    signal?: AbortSignal
    attributes?: Record<string, string>
  }): Promise<{ object: z.infer<S>; usage: AiUsage; model: string }>
  streamText(input: {
    task: AiTask
    tier: AiTier
    system?: string
    messages: AiMessage[]
    signal?: AbortSignal
    attributes?: Record<string, string>
  }): {
    textStream: AsyncIterable<string>
    result: Promise<AiTextResult>
  }
  generateWithTools<S extends z.ZodType = z.ZodType>(input: {
    task: AiTask
    tier: AiTier
    system?: string
    messages: AiMessage[]
    tools: Record<string, AiToolDefinition>
    maxSteps: number
    output?: S
    signal?: AbortSignal
    attributes?: Record<string, string>
  }): Promise<AiToolsResult<S>>
  embed(input: { task: AiTask; values: string[]; attributes?: Record<string, string> }): Promise<{
    embeddings: number[][]
    usage: { tokens: number }
    model: string
  }>
}
