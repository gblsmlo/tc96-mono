/**
 * The pure entry: types and the request context. Importing it never starts a logger — that only
 * happens through `createLogger` of `@tc96/observability/runtime`, which the app calls with its own env.
 */
export type { AuditActorType, AuditEvent } from './audit'
export * from './context'
export type { Log, LogEvent, LoggerOptions, LogLevel } from './logger'
