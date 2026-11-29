import type { ActivityEntityType, ActivityEvent, ActivityPage, ListActivityQuery } from './contract'

// The ports of the activity domain (ADR-0011): what it needs from storage, in its own words. `@tc96/database/stores`
// implements them (`createActivityStore`). The store is built on a database handle that may be the caller's
// transaction, already inside `withOrganization`: the event then commits or rolls back with the write it describes.

/** One event as the store writes it: the actor type is already decided. */
export type ActivityRecord = {
  organizationId: number
  entityType: ActivityEntityType
  entityId: number
  actorUserId: number | null
  actorType: ActivityEvent['actorType']
  action: string
  changes: ActivityEvent['changes']
}

export type ListActivityInput = ListActivityQuery & {
  organizationId: number
  entityType: ActivityEntityType
  entityId: number
  /** Keeps only the actions of one entity, when two kinds of record share an entity type. */
  actionPrefix?: string
}

export interface ActivityGateway {
  /** Writes every event in one statement: all or none. */
  record(events: readonly ActivityRecord[]): Promise<void>
  /** Newest first, by `occurredAt` then `id`; `cursor` is the id of the last event of the previous page. */
  list(input: ListActivityInput): Promise<ActivityPage>
}
