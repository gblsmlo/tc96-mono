import { createHttpContext, type ObservabilityContext } from '@tc96/observability'
import {
  endRequestSpan,
  type Log,
  type RequestSpan,
  startRequestSpan,
  withRequestSpan,
} from '@tc96/observability/runtime'
import { Elysia } from 'elysia'

type Started = {
  context: ObservabilityContext
  span: RequestSpan
  startedAt: number
  extra?: Record<string, unknown>
  error?: unknown
}

/**
 * One server span and one `http.request` log event per request. The span continues the caller's
 * `traceparent` and stays active through the handler, so `traceOperation` calls below it become its
 * children. The answer carries `x-request-id` (the caller's own, or a new one) and `x-trace-id`.
 * Path only, never the query string: it can carry tokens. `log` is the app's logger, or a
 * test's reader of the events.
 */
export const observability = (log: Log) => {
  const started = new WeakMap<Request, Started>()

  const finish = (request: Request, status: number) => {
    const entry = started.get(request)
    if (!entry) return
    started.delete(request)
    endRequestSpan(entry.span, status, entry.error)
    withRequestSpan(entry.span, () =>
      log({
        level: status >= 500 ? 'error' : 'info',
        message: 'http.request',
        context: {
          ...entry.context,
          status,
          durationMs: Math.round(performance.now() - entry.startedAt),
          ...entry.extra,
        },
      }),
    )
  }

  return new Elysia({ name: 'observability' })
    .onRequest(({ request, set }) => {
      const context = createHttpContext(request)
      const span = startRequestSpan(request)
      started.set(request, { context, span, startedAt: performance.now() })
      set.headers['x-request-id'] = context.requestId
      const traceId = span.span.spanContext().traceId
      if (/^[0-9a-f]{32}$/.test(traceId) && !/^0+$/.test(traceId)) set.headers['x-trace-id'] = traceId
    })
    .onError({ as: 'global' }, ({ request, code, error }) => {
      const entry = started.get(request)
      if (!entry) return
      // Only the unexpected ones carry the error: a validation error holds the raw input.
      const expected = code === 'VALIDATION' || code === 'PARSE' || code === 'NOT_FOUND'
      entry.extra = expected ? { code } : { code, error }
      if (!expected) entry.error = error
    })
    .onAfterResponse({ as: 'global' }, ({ request, set }) => finish(request, Number(set.status ?? 200)))
}
