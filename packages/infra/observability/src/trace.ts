import { SpanStatusCode } from '@opentelemetry/api'
import { createHttpContext, createObservabilityContext, type ObservabilityContext } from './context'
import type { Log } from './logger'
import { toError, tracer } from './otel'
import { redactPath } from './redact'

type TraceOptions = {
  name: string
  context?: Partial<ObservabilityContext>
  metadata?: Record<string, unknown>
}

const primitives = (metadata: Record<string, unknown> = {}) =>
  Object.fromEntries(
    Object.entries(metadata).filter(([, value]) => ['string', 'number', 'boolean'].includes(typeof value)),
  ) as Record<string, string | number | boolean>

/**
 * A span around `operation`, child of the active one, plus `trace.start`, `trace.end` (with
 * `durationMs`) or `trace.error` in `log`. The log events carry the span's `traceId` and `spanId`.
 * Rethrows. Without `initTracing` the span is a no-op and the logs just have no ids.
 */
export const traceOperation = <T>(
  log: Log,
  options: TraceOptions,
  operation: (context: ObservabilityContext) => Promise<T> | T,
): Promise<T> => {
  const context = createObservabilityContext(options.context)
  const base = { ...context, metadata: options.metadata, spanName: options.name }

  return tracer().startActiveSpan(
    options.name,
    { attributes: { 'request.id': context.requestId, ...primitives(options.metadata) } },
    async (span) => {
      const startedAt = performance.now()
      log({ level: 'info', message: 'trace.start', context: base })
      try {
        const result = await operation(context)
        log({
          level: 'info',
          message: 'trace.end',
          context: { ...base, durationMs: Math.round(performance.now() - startedAt) },
        })
        return result
      } catch (error) {
        span.recordException(toError(error))
        span.setStatus({ code: SpanStatusCode.ERROR })
        log({
          level: 'error',
          message: 'trace.error',
          context: { ...base, durationMs: Math.round(performance.now() - startedAt), error },
        })
        throw error
      } finally {
        span.end()
      }
    },
  )
}

export const traceHttpRequest = <T>(
  log: Log,
  request: Request,
  operation: (context: ObservabilityContext) => Promise<T> | T,
) =>
  traceOperation(
    log,
    {
      name: 'http.request',
      context: createHttpContext(request),
      metadata: { method: request.method, path: redactPath(new URL(request.url).pathname) },
    },
    operation,
  )
