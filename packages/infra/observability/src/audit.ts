import type { ObservabilityContext } from './context'
import { logEvent } from './logger'

export type AuditActorType = 'system' | 'user' | 'worker'

export type AuditEvent = {
  action: string
  actorType: AuditActorType
  actorId?: string
  entityType?: string
  entityId?: string
  beforeRef?: string
  afterRef?: string
  metadata?: Record<string, unknown>
}

/** Goes to the log only: it is not a durable audit trail. */
export const auditEvent = (event: AuditEvent, context?: Partial<ObservabilityContext>) => {
  logEvent({ level: 'info', message: 'audit.event', context: { ...context, ...event, eventType: 'audit' } })
}
