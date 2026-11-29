import { createAnthropic } from '@ai-sdk/anthropic'
import {
  APICallError,
  type EmbeddingModel,
  JSONParseError,
  type LanguageModel,
  LoadAPIKeyError,
  NoObjectGeneratedError,
  NoOutputGeneratedError,
  NoSuchModelError,
  Output,
  TypeValidationError,
  embedMany,
  generateText,
  jsonSchema,
  stepCountIs,
  streamText as sdkStreamText,
  tool,
  zodSchema,
} from 'ai'
import { AiAbortedError, AiConfigError, AiOutputError, AiProviderError, toOutputIssues } from './errors'
import { type Masker, createMasker, createStreamRestorer, maskDeep, maskMany } from './mask'
import { createOpenRouterEmbeddingModel } from './openrouter'
import { startCallSpan } from './telemetry'
import {
  type AiCallEvent,
  type AiClient,
  type AiConfig,
  type AiMessage,
  type AiTask,
  type AiTextResult,
  type AiTier,
  type AiToolCall,
  type AiToolsResult,
  type AiUsage,
  DEFAULT_AI_MODELS,
  type OptionalAiConfig,
} from './types'

export type ModelResolver = {
  provider: string
  embeddingProvider?: string
  language(modelId: string, task: AiTask, options?: { tools: boolean }): LanguageModel
  embedding(modelId: string, task: AiTask): EmbeddingModel
}

export type ModelCall = {
  task: AiTask
  tier: AiTier | 'embedding'
  kind: 'object' | 'text' | 'embed' | 'tools'
  system?: string
  prompt?: string
  messages?: AiMessage[]
  values?: string[]
  /** The masked results sent back to the model, appended as the loop runs. */
  toolResults?: unknown[]
}

export type ClientHooks = {
  record?: (call: ModelCall) => void
  passThrough?: (error: unknown) => boolean
}

const propertyNames = (node: unknown, found = new Set<string>()): Set<string> => {
  if (Array.isArray(node)) for (const item of node) propertyNames(item, found)
  else if (node && typeof node === 'object')
    for (const [key, value] of Object.entries(node)) {
      if (key === 'properties' && value && typeof value === 'object')
        for (const name of Object.keys(value)) found.add(name)
      propertyNames(value, found)
    }
  return found
}

const NO_USAGE: AiUsage = { inputTokens: 0, outputTokens: 0 }

const toUsage = (usage: { inputTokens: number | undefined; outputTokens: number | undefined }): AiUsage => ({
  inputTokens: usage.inputTokens ?? 0,
  outputTokens: usage.outputTokens ?? 0,
})

const isAiError = (error: unknown) =>
  error instanceof AiOutputError ||
  error instanceof AiProviderError ||
  error instanceof AiAbortedError ||
  error instanceof AiConfigError

const restoreDeep = (value: unknown, restore: (text: string) => string): unknown => {
  if (typeof value === 'string') return restore(value)
  if (Array.isArray(value)) return value.map((item) => restoreDeep(item, restore))
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, restoreDeep(item, restore)]))
  return value
}

const plainMasker: Masker = {
  reserve: () => undefined,
  mask: (text) => text,
  restore: (text) => text,
  longestPlaceholder: () => 0,
}

const addUsage = (total: AiUsage, step: AiUsage): AiUsage => ({
  inputTokens: total.inputTokens + step.inputTokens,
  outputTokens: total.outputTokens + step.outputTokens,
})

/** Every SDK error becomes one of ours without `cause`: the SDK's carry the request body and the response text. */
const mapError = (task: AiTask, error: unknown, signal: AbortSignal | undefined, hooks: ClientHooks): Error => {
  if (isAiError(error) || hooks.passThrough?.(error)) return error as Error
  if (signal?.aborted || (error instanceof Error && error.name === 'AbortError')) return new AiAbortedError(task)
  if (APICallError.isInstance(error))
    return new AiProviderError(task, {
      retryable: error.isRetryable,
      ...(error.statusCode !== undefined ? { status: error.statusCode } : {}),
    })
  if (
    NoObjectGeneratedError.isInstance(error) ||
    NoOutputGeneratedError.isInstance(error) ||
    JSONParseError.isInstance(error) ||
    TypeValidationError.isInstance(error)
  )
    return new AiOutputError(task, [{ code: 'invalid_json', path: [], message: 'The answer is not valid JSON' }])
  if (NoSuchModelError.isInstance(error)) return new AiConfigError(task, 'the provider has no such model')
  if (LoadAPIKeyError.isInstance(error)) return new AiConfigError(task, 'the provider key is missing or invalid')
  return new AiProviderError(task, { retryable: false })
}

/** The gateway over any model resolver: `createAi` plugs Anthropic in, the mock plugs scripted models in. */
export const createAiClient = (resolver: ModelResolver, config: AiConfig, hooks: ClientHooks = {}): AiClient => {
  const shouldMask = config.maskIdentifiers ?? true
  const maskTexts = (texts: string[]) =>
    shouldMask ? maskMany(texts) : { texts, restore: (answer: string) => answer, longestPlaceholder: 0 }

  const begin = (
    meta: Pick<AiCallEvent, 'task' | 'tier' | 'model' | 'kind'>,
    attributes?: Record<string, string>,
    provider = resolver.provider,
  ) => {
    const startedAt = performance.now()
    const span = startCallSpan({ ...meta, provider, attributes })
    let finished = false
    const emit = (usage: AiUsage, error?: Error, toolCalls?: number) => {
      if (finished) return
      finished = true
      const event: AiCallEvent = {
        ...meta,
        usage,
        durationMs: Math.round(performance.now() - startedAt),
        outcome: error ? 'error' : 'ok',
        ...(error ? { errorName: error.name } : {}),
        ...(attributes ? { attributes: { ...attributes } } : {}),
        ...span.ids,
      }
      span.run(() => {
        try {
          config.onFinish?.(event)
        } catch {
          // an observer that throws must not fail the call
        }
      })
      const spanUsage = error && usage === NO_USAGE ? undefined : usage
      span.end({
        ...(spanUsage ? { usage: spanUsage } : {}),
        ...(error ? { error } : {}),
        ...(toolCalls === undefined ? {} : { toolCalls }),
      })
    }
    return {
      ok: (usage: AiUsage, toolCalls?: number) => emit(usage, undefined, toolCalls),
      fail: (error: Error, usage: AiUsage = NO_USAGE, toolCalls?: number): Error => {
        emit(usage, error, toolCalls)
        return error
      },
      abort: () => emit(NO_USAGE, new AiAbortedError(meta.task)),
    }
  }

  return {
    async generateObject({ task, tier, schema, system, prompt, signal, attributes }) {
      const model = config.models[tier]
      const call = begin({ task, tier, model, kind: 'object' }, attributes)
      let usage = NO_USAGE
      try {
        const masked = maskTexts(system === undefined ? [prompt] : [system, prompt])
        const maskedPrompt = masked.texts.at(-1) as string
        const maskedSystem = system === undefined ? undefined : (masked.texts[0] as string)
        hooks.record?.({
          task,
          tier,
          kind: 'object',
          ...(maskedSystem === undefined ? {} : { system: maskedSystem }),
          prompt: maskedPrompt,
        })
        // The SDK would validate the masked answer, and `[EMAIL_1]` fails `z.email()`: validate after the restore.
        const schemaJson = await zodSchema(schema).jsonSchema
        const result = await generateText({
          model: resolver.language(model, task),
          ...(maskedSystem === undefined ? {} : { instructions: maskedSystem }),
          prompt: maskedPrompt,
          output: Output.object({ schema: jsonSchema(schemaJson) }),
          abortSignal: signal,
          maxRetries: 0,
        })
        usage = toUsage(result.usage)
        const parsed = schema.safeParse(restoreDeep(result.output, masked.restore))
        if (!parsed.success)
          throw new AiOutputError(task, toOutputIssues(parsed.error.issues, propertyNames(schemaJson)))
        call.ok(usage)
        return { object: parsed.data, usage, model }
      } catch (error) {
        throw call.fail(mapError(task, error, signal, hooks), usage)
      }
    },

    async generateWithTools({ task, tier, system, messages, tools, maxSteps, output, signal, attributes }) {
      const model = config.models[tier]
      const call = begin({ task, tier, model, kind: 'tools' }, attributes)
      let usage = NO_USAGE
      const toolCalls: AiToolCall[] = []
      try {
        if (!Number.isInteger(maxSteps) || maxSteps < 1)
          throw new AiConfigError(task, 'maxSteps must be a positive integer')
        if (signal?.aborted) throw new AiAbortedError(task)

        const masker = shouldMask ? createMasker() : plainMasker
        masker.reserve(
          system === undefined ? messages.map((m) => m.content) : [system, ...messages.map((m) => m.content)],
        )
        const maskedSystem = system === undefined ? undefined : masker.mask(system)
        const maskedMessages = messages.map((message) => ({
          role: message.role,
          content: masker.mask(message.content),
        }))
        const toolResults: unknown[] = []
        hooks.record?.({
          task,
          tier,
          kind: 'tools',
          ...(maskedSystem === undefined ? {} : { system: maskedSystem }),
          messages: maskedMessages,
          toolResults,
        })

        // The SDK would validate a masked input, and `[CPF_1]` fails `z.string().length(11)`: the wrapper validates after the restore.
        const failed = new Set<string>()
        const sdkTools = Object.fromEntries(
          await Promise.all(
            Object.entries(tools).map(async ([name, definition]) => {
              const inputSchema = jsonSchema(await zodSchema(definition.input).jsonSchema)
              const refuse = (toolCallId: string, errorName: string) => {
                failed.add(toolCallId)
                const result = { error: errorName }
                toolResults.push(result)
                return result
              }
              return [
                name,
                tool({
                  description: definition.description,
                  inputSchema,
                  execute: async (raw: unknown, { toolCallId, abortSignal }) => {
                    try {
                      const parsed = definition.input.safeParse(restoreDeep(raw, masker.restore))
                      if (!parsed.success) return refuse(toolCallId, 'InvalidToolInput')
                      const result = await definition.execute(parsed.data as never, { signal: abortSignal ?? signal })
                      const masked = maskDeep(masker, JSON.parse(JSON.stringify(result ?? null)))
                      toolResults.push(masked)
                      return masked
                    } catch (error) {
                      return refuse(toolCallId, error instanceof Error ? error.name : 'Error')
                    }
                  },
                }),
              ] as const
            }),
          ),
        )

        const schemaJson = output ? await zodSchema(output).jsonSchema : undefined
        const result = await generateText({
          model: resolver.language(model, task, { tools: true }),
          ...(maskedSystem === undefined ? {} : { instructions: maskedSystem }),
          messages: maskedMessages,
          tools: sdkTools,
          stopWhen: [stepCountIs(maxSteps), () => signal?.aborted === true],
          ...(schemaJson ? { output: Output.object({ schema: jsonSchema(schemaJson) }) } : {}),
          abortSignal: signal,
          maxRetries: 0,
          onStepEnd: (step) => {
            usage = addUsage(usage, toUsage(step.usage))
            for (const part of step.content)
              if (part.type === 'tool-result' || part.type === 'tool-error')
                toolCalls.push({
                  name: part.toolName,
                  ok: part.type === 'tool-result' && !failed.has(part.toolCallId),
                })
          },
        })
        if (signal?.aborted) throw new AiAbortedError(task)

        const text = masker.restore(result.text)
        let object: unknown
        if (output && schemaJson) {
          const parsed = output.safeParse(restoreDeep(result.output, masker.restore))
          if (!parsed.success)
            throw new AiOutputError(task, toOutputIssues(parsed.error.issues, propertyNames(schemaJson)))
          object = parsed.data
        }
        call.ok(usage, toolCalls.length)
        return { text, ...(output ? { object } : {}), toolCalls, usage, model } as AiToolsResult<
          NonNullable<typeof output>
        >
      } catch (error) {
        throw call.fail(mapError(task, error, signal, hooks), usage, toolCalls.length)
      }
    },

    streamText({ task, tier, system, messages, signal, attributes }) {
      const model = config.models[tier]
      const call = begin({ task, tier, model, kind: 'text' }, attributes)

      type Item = { chunk: string } | { error: Error } | { done: true }
      const queue: Item[] = []
      let wake: (() => void) | undefined
      const push = (item: Item) => {
        queue.push(item)
        wake?.()
        wake = undefined
      }

      // Own controller: the consumer leaving the stream must stop the SDK call, whatever the caller's signal does.
      const controller = new AbortController()
      const onCallerAbort = () => {
        controller.abort(signal?.reason)
        call.abort()
      }
      if (signal?.aborted) onCallerAbort()
      else signal?.addEventListener('abort', onCallerAbort, { once: true })

      let ended = false
      const textStream: AsyncIterable<string> = {
        [Symbol.asyncIterator]: () => ({
          async next() {
            for (;;) {
              if (ended) return { done: true, value: undefined }
              const item = queue.shift()
              if (!item) {
                await new Promise<void>((resolve) => {
                  wake = resolve
                })
                continue
              }
              if ('chunk' in item) return { done: false, value: item.chunk }
              ended = true
              if ('error' in item) throw item.error
              return { done: true, value: undefined }
            }
          },
          async return() {
            ended = true
            controller.abort()
            call.abort()
            return { done: true, value: undefined }
          },
        }),
      }

      const result = (async (): Promise<AiTextResult> => {
        let usage = NO_USAGE
        try {
          const masked = maskTexts(
            system === undefined ? messages.map((m) => m.content) : [system, ...messages.map((m) => m.content)],
          )
          const maskedSystem = system === undefined ? undefined : (masked.texts[0] as string)
          const maskedContents = system === undefined ? masked.texts : masked.texts.slice(1)
          const maskedMessages = messages.map((message, index) => ({
            role: message.role,
            content: maskedContents[index] as string,
          }))
          hooks.record?.({
            task,
            tier,
            kind: 'text',
            ...(maskedSystem === undefined ? {} : { system: maskedSystem }),
            messages: maskedMessages,
          })

          const stream = sdkStreamText({
            model: resolver.language(model, task),
            ...(maskedSystem === undefined ? {} : { instructions: maskedSystem }),
            messages: maskedMessages,
            abortSignal: controller.signal,
            maxRetries: 0,
            // The SDK logs stream errors to the console by default; they arrive as `error` parts below.
            onError: () => undefined,
          })
          const restorer = createStreamRestorer(masked.restore, masked.longestPlaceholder)
          let raw = ''
          let finished = false
          for await (const part of stream.fullStream) {
            if (part.type === 'text-delta') {
              raw += part.text
              const chunk = restorer.push(part.text)
              if (chunk) push({ chunk })
            } else if (part.type === 'error') throw part.error
            else if (part.type === 'abort') throw new AiAbortedError(task)
            else if (part.type === 'finish') {
              usage = toUsage(part.totalUsage)
              finished = true
            }
          }
          if (!finished)
            throw controller.signal.aborted ? new AiAbortedError(task) : new AiProviderError(task, { retryable: true })

          const tail = restorer.flush()
          if (tail) push({ chunk: tail })
          call.ok(usage)
          push({ done: true })
          return { text: masked.restore(raw), usage, model }
        } catch (error) {
          const mapped = call.fail(mapError(task, error, controller.signal, hooks), usage)
          push({ error: mapped })
          throw mapped
        } finally {
          signal?.removeEventListener('abort', onCallerAbort)
        }
      })()
      // The caller may read only the stream; the rejection is still delivered to whoever awaits `result`.
      result.catch(() => undefined)

      return { textStream, result }
    },

    async embed({ task, values, attributes }) {
      const model = config.embeddings?.model ?? ''
      const call = begin(
        { task, tier: 'embedding', model, kind: 'embed' },
        attributes,
        resolver.embeddingProvider ?? resolver.provider,
      )
      let usage = NO_USAGE
      try {
        if (!config.embeddings) throw new AiConfigError(task, 'embeddings is not configured')
        const masked = maskTexts(values)
        hooks.record?.({ task, tier: 'embedding', kind: 'embed', values: masked.texts })
        if (values.length === 0) {
          call.ok(usage)
          return { embeddings: [], usage: { tokens: 0 }, model }
        }

        let embeddingModel: EmbeddingModel
        try {
          embeddingModel = resolver.embedding(model, task)
        } catch (error) {
          throw hooks.passThrough?.(error)
            ? error
            : new AiConfigError(task, `the provider has no embedding model ${model}`)
        }
        const result = await embedMany({ model: embeddingModel, values: masked.texts, maxRetries: 0 })
        usage = { inputTokens: result.usage.tokens, outputTokens: 0 }
        call.ok(usage)
        return { embeddings: result.embeddings, usage: { tokens: result.usage.tokens }, model }
      } catch (error) {
        throw call.fail(mapError(task, error, undefined, hooks), usage)
      }
    },
  }
}

export const createAi = (config: AiConfig): AiClient => {
  const provider = createAnthropic({ apiKey: config.apiKey })
  return createAiClient(
    {
      provider: 'anthropic',
      embeddingProvider: 'openrouter',
      language: (modelId) => provider(modelId),
      embedding: (modelId) => {
        if (!config.embeddings) throw new Error('embeddings is not configured')
        return createOpenRouterEmbeddingModel({ ...config.embeddings, model: modelId })
      },
    },
    config,
  )
}

/** An empty or missing id falls back to the default of its tier. */
export const resolveAiModels = (models?: Partial<AiConfig['models']>): AiConfig['models'] => ({
  fast: models?.fast || DEFAULT_AI_MODELS.fast,
  smart: models?.smart || DEFAULT_AI_MODELS.smart,
})

/** `null` when the key is missing or empty, so the api boots without the provider and AI routes answer 503. */
export const createOptionalAi = (config: OptionalAiConfig): AiClient | null => {
  const apiKey = config.apiKey?.trim()
  if (!apiKey) return null
  return createAi({ ...config, apiKey, models: resolveAiModels(config.models) })
}
