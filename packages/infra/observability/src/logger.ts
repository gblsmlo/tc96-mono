import pino from 'pino'
import { activeSpanIds } from './otel'
import { sanitize } from './redact'

export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

export type LogEvent = {
  level: LogLevel
  message: string
  context?: Record<string, unknown>
}

export type Log = (event: LogEvent) => void

export type LoggerOptions = {
  /** The lowest level written; `silent` writes nothing. */
  level: LogLevel | 'silent'
  /** Colored, one-line output through `pino-pretty`, for a terminal; JSON lines otherwise. */
  pretty?: boolean
}

/**
 * A Pino logger of JSON lines (`level`, `message`, `timestamp`, the sanitized `context`, and the active span's `traceId`
 * and `spanId`), as the `Log` every part of this package and the app's adapters take. The app reads the level from
 * its own env and calls this once (ARCH-11): the package never reads the environment.
 */
export const createLogger = ({ level, pretty = false }: LoggerOptions): Log => {
  const logger = pino({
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
  return (event) => {
    logger[event.level]({ context: sanitize(event.context) }, event.message)
  }
}
