import { type RecordActivityInput, recordActivityInput } from './contract'
import type { ActivityPage } from './contract'
import type { ActivityGateway, ActivityRecord, ActorNames, ListActivityInput } from './gateway'

const toRecord = (input: RecordActivityInput): ActivityRecord => {
  const event = recordActivityInput.parse(input)
  return { ...event, actorType: event.actorUserId === null ? 'system' : 'user' }
}

export async function recordActivity(activity: ActivityGateway, input: RecordActivityInput) {
  await activity.record([toRecord(input)])
}

/** Several events in one write, for a change that touches many records at once. None is written if one is refused. */
export async function recordActivities(activity: ActivityGateway, inputs: readonly RecordActivityInput[]) {
  if (inputs.length === 0) return
  await activity.record(inputs.map(toRecord))
}

/** One page of a record's events, each with its actor's name. No access check: the caller has already read the record. */
export async function listActivity(
  activity: ActivityGateway,
  actors: ActorNames,
  input: ListActivityInput,
): Promise<ActivityPage> {
  const { items, nextCursor } = await activity.list(input)
  const ids = [...new Set(items.flatMap(({ actorUserId }) => (actorUserId === null ? [] : [actorUserId])))]
  const names = new Map((ids.length === 0 ? [] : await actors.namesOf(ids)).map(({ id, name }) => [id, name]))
  return {
    items: items.map(({ actorUserId, ...event }) => {
      const name = actorUserId === null ? undefined : names.get(actorUserId)
      return { ...event, actor: actorUserId === null || name === undefined ? null : { id: actorUserId, name } }
    }),
    nextCursor,
  }
}
