import pino from 'pino'
import { activeSpanIds } from './otel'
import { sanitize } from './redact'

export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

export type LogEvent = {
  level: LogLevel
  message: string
  context?: Record<string, unknown>
}

export type LoggingOptions = {
  level: LogLevel | 'silent'
  /** Colored, one line per event (pino-pretty), for a terminal; JSON otherwise. */
  pretty?: boolean
}

let logger: pino.Logger | undefined

/**
 * Call once, from the composition root, with the level from the app's own env. Until it runs
 * `logEvent` writes nothing, as the tracer is a no-op before `initTracing`: importing this package
 * reads no environment. Calling it again is a no-op.
 */
export const initLogging = ({ level, pretty = false }: LoggingOptions) => {
  logger ??= pino({
    base: undefined,
    formatters: { level: (label) => ({ level: label }) },
    level,
    messageKey: 'message',
    // `traceId` and `spanId` of the active span, so every log line can be found from its trace.
    mixin: activeSpanIds,
    timestamp: () => `,"timestamp":"${new Date().toISOString()}"`,
    transport: pretty
      ? {
          target: 'pino-pretty',
          options: { colorize: true, ignore: 'pid,hostname', messageKey: 'message', translateTime: 'SYS:standard' },
        }
      : undefined,
  })
}

export const logEvent = (event: LogEvent) => {
  logger?.[event.level]({ context: sanitize(event.context) }, event.message)
}
