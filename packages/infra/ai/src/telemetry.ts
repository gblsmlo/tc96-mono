import { type Attributes, type Span, SpanKind, SpanStatusCode, context, trace } from '@opentelemetry/api'
import type { AiCallEvent, AiUsage } from './types'

export const AI_TRACER_NAME = 'tc96.ai'

export const AI_ATTR = {
  operation: 'gen_ai.operation.name',
  provider: 'gen_ai.provider.name',
  model: 'gen_ai.request.model',
  inputTokens: 'gen_ai.usage.input_tokens',
  outputTokens: 'gen_ai.usage.output_tokens',
  taskId: 'tc96.ai.task.id',
  taskVersion: 'tc96.ai.task.version',
  tier: 'tc96.ai.tier',
  outcome: 'tc96.ai.outcome',
  toolCalls: 'tc96.ai.tool_calls',
  errorType: 'error.type',
  callerPrefix: 'tc96.ai.attr.',
} as const

const SPAN_NAME = { object: 'ai.object', text: 'ai.text', embed: 'ai.embed', tools: 'ai.tools' } as const

const OPERATION = { object: 'generate_content', text: 'generate_content', embed: 'embeddings', tools: 'chat' } as const

export type CallSpanInput = Pick<AiCallEvent, 'task' | 'tier' | 'model' | 'kind'> & {
  provider: string
  attributes?: Record<string, string> | undefined
}

export type CallSpanResult = { usage?: AiUsage; error?: Error; toolCalls?: number }

export type CallSpan = {
  ids: { traceId?: string; spanId?: string }
  /** Runs `fn` with the call span active, so the logger mixin reads its ids. */
  run<T>(fn: () => T): T
  end(result: CallSpanResult): void
}

const isGatewayName = (name: string) =>
  name === 'AiOutputError' || name === 'AiProviderError' || name === 'AiAbortedError' || name === 'AiConfigError'

const quiet = (fn: () => void) => {
  try {
    fn()
  } catch {
    // an exporter or processor that throws must not fail the call
  }
}

const startAttributes = ({ kind, task, tier, model, provider, attributes }: CallSpanInput): Attributes => ({
  [AI_ATTR.operation]: OPERATION[kind],
  [AI_ATTR.provider]: provider,
  ...(model ? { [AI_ATTR.model]: model } : {}),
  [AI_ATTR.taskId]: task.id,
  [AI_ATTR.taskVersion]: task.version,
  [AI_ATTR.tier]: tier,
  ...Object.fromEntries(Object.entries(attributes ?? {}).map(([key, value]) => [AI_ATTR.callerPrefix + key, value])),
})

export const startCallSpan = (input: CallSpanInput): CallSpan => {
  let span: Span | undefined
  quiet(() => {
    const started = trace
      .getTracer(AI_TRACER_NAME)
      .startSpan(SPAN_NAME[input.kind], { kind: SpanKind.CLIENT, attributes: startAttributes(input) }, context.active())
    if (started.isRecording()) span = started
  })

  const spanContext = span?.spanContext()
  return {
    ids: spanContext ? { traceId: spanContext.traceId, spanId: spanContext.spanId } : {},
    run: (fn) => (span ? context.with(trace.setSpan(context.active(), span), fn) : fn()),
    end: ({ usage, error, toolCalls }) => {
      const current = span
      if (!current) return
      quiet(() => {
        current.setAttribute(AI_ATTR.outcome, error ? 'error' : 'ok')
        if (usage) {
          current.setAttribute(AI_ATTR.inputTokens, usage.inputTokens)
          if (input.kind !== 'embed') current.setAttribute(AI_ATTR.outputTokens, usage.outputTokens)
        }
        if (toolCalls !== undefined) current.setAttribute(AI_ATTR.toolCalls, toolCalls)
        if (error) {
          current.setAttribute(AI_ATTR.errorType, error.name)
          // A pass-through error (mock only) is not ours, so its message may hold anything.
          current.recordException({ name: error.name, message: isGatewayName(error.name) ? error.message : error.name })
          current.setStatus({ code: SpanStatusCode.ERROR, message: error.name })
        }
      })
      quiet(() => current.end())
    },
  }
}
