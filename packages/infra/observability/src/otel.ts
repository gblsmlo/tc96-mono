import { AsyncLocalStorage } from 'node:async_hooks'
import {
  type Context,
  type ContextManager,
  context,
  propagation,
  ROOT_CONTEXT,
  type Span,
  SpanKind,
  SpanStatusCode,
  trace,
} from '@opentelemetry/api'
import { W3CTraceContextPropagator } from '@opentelemetry/core'
import { redactPath } from './redact'
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http'
import { resourceFromAttributes } from '@opentelemetry/resources'
import { BatchSpanProcessor, TracerProvider } from '@opentelemetry/sdk-trace'

/**
 * The SDK ships no async context manager for Node/Bun, so this is AsyncLocalStorage under the
 * ContextManager contract. `enterWith` is what lets a framework hook that does not wrap the handler
 * (Elysia's `onRequest`) still make a span active for the rest of the request.
 */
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
  bind<T>(ctx: Context, target: T): T {
    if (typeof target !== 'function') return target
    const bound = (...args: unknown[]) => this.with(ctx, target as (...a: unknown[]) => unknown, undefined, ...args)
    return bound as T
  }
  enterWith(ctx: Context) {
    this.storage.enterWith(ctx)
  }
  enable() {
    return this
  }
  disable() {
    this.storage.disable()
    return this
  }
}

export type TracingOptions = {
  serviceName: string
  /** OTLP/HTTP base URL, e.g. http://localhost:4318. Without it spans are created but not exported. */
  endpoint?: string
}

let manager: AsyncLocalStorageContextManager | undefined
let provider: TracerProvider | undefined

/**
 * Call once, from the composition root. Until it runs the global tracer is a no-op, so nothing
 * breaks, but there are no ids. Calling it again is a no-op.
 */
export const initTracing = ({ serviceName, endpoint }: TracingOptions) => {
  if (!manager || !provider) {
    manager = new AsyncLocalStorageContextManager()
    provider = new TracerProvider({
      resource: resourceFromAttributes({ 'service.name': serviceName }),
      spanProcessors: endpoint
        ? [
            new BatchSpanProcessor({
              exporter: new OTLPTraceExporter({ url: `${endpoint.replace(/\/$/, '')}/v1/traces` }),
            }),
          ]
        : [],
    })
    trace.setGlobalTracerProvider(provider)
    context.setGlobalContextManager(manager)
    propagation.setGlobalPropagator(new W3CTraceContextPropagator())
  }
  return { shutdown: () => provider?.shutdown() ?? Promise.resolve() }
}

/** Anything thrown becomes an Error the span can record, without `String(object)`. */
export const toError = (error: unknown) => (error instanceof Error ? error : new Error(JSON.stringify(error)))

export const tracer = () => trace.getTracer('@tc96/observability')

/** `{ traceId, spanId }` of the active span, or nothing when there is none (or tracing is off). */
export const activeSpanIds = () => {
  const span = trace.getActiveSpan()
  const ids = span?.spanContext()
  return ids && trace.isSpanContextValid(ids) ? { traceId: ids.traceId, spanId: ids.spanId } : {}
}

export type RequestSpan = { span: Span; context: Context }

/**
 * Opens the server span of a request, continuing the caller's `traceparent` when it sent one, and
 * makes it the active span for the rest of the request. Pair it with `endRequestSpan`.
 */
export const startRequestSpan = (request: Request): RequestSpan => {
  // Never the raw path: a reset link carries its token in it (`redactPath`).
  const path = redactPath(new URL(request.url).pathname)
  const parent = propagation.extract(ROOT_CONTEXT, Object.fromEntries(request.headers))
  const span = tracer().startSpan(
    `${request.method} ${path}`,
    {
      kind: SpanKind.SERVER,
      attributes: { 'http.request.method': request.method, 'url.path': path },
    },
    parent,
  )
  const ctx = trace.setSpan(parent, span)
  manager?.enterWith(ctx)
  return { span, context: ctx }
}

/** Runs `fn` with the request's span active, for code that runs outside the request's async chain. */
export const withRequestSpan = <T>({ context: ctx }: RequestSpan, fn: () => T): T => context.with(ctx, fn)

export const endRequestSpan = ({ span }: RequestSpan, status: number, error?: unknown) => {
  span.setAttribute('http.response.status_code', status)
  if (error) span.recordException(toError(error))
  if (status >= 500) span.setStatus({ code: SpanStatusCode.ERROR })
  span.end()
}
