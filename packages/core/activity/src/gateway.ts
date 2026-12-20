import type { ActivityEntityType, ActivityEvent, ListActivityQuery } from './contract'

// The ports of the activity domain: what it needs from storage, in its own words. `@tc96/database/stores`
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

/** One stored event, with the id of its actor: the name is not activity's data. */
export type StoredActivityEvent = Omit<ActivityEvent, 'actor'> & { actorUserId: number | null }

export interface ActivityGateway {
  /** Writes every event in one statement: all or none. */
  record(events: readonly ActivityRecord[]): Promise<void>
  /** Newest first, by `occurredAt` then `id`; `cursor` is the id of the last event of the previous page. */
  list(input: ListActivityInput): Promise<{ items: StoredActivityEvent[]; nextCursor: number | null }>
}

/**
 * Who the actors are: the name of each user id, owned by the users capability. The composition root fills it with
 * the users use-case `getUserNames` (ARCH-07); an unknown or deleted user is left out and shows as no actor.
 */
export interface ActorNames {
  namesOf(ids: readonly number[]): Promise<{ id: number; name: string }[]>
}
