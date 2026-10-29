import { createEnv, logEnv } from '@tc96/env'
import pino from 'pino'
import { activeSpanIds } from './otel'
import { sanitize } from './redact'

export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

export type LogEvent = {
  level: LogLevel
  message: string
  context?: Record<string, unknown>
}

const env = createEnv(logEnv)

const logger = pino({
  base: undefined,
  formatters: { level: (label) => ({ level: label }) },
  level: env.LOG_LEVEL,
  messageKey: 'message',
  // `traceId` and `spanId` of the active span, so every log line can be found from its trace.
  mixin: activeSpanIds,
  timestamp: () => `,"timestamp":"${new Date().toISOString()}"`,
  transport:
    env.NODE_ENV === 'development'
      ? {
          target: 'pino-pretty',
          options: { colorize: true, ignore: 'pid,hostname', messageKey: 'message', translateTime: 'SYS:standard' },
        }
      : undefined,
})

export const logEvent = (event: LogEvent) => {
  logger[event.level]({ context: sanitize(event.context) }, event.message)
}
