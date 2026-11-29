import { type RecordActivityInput, recordActivityInput } from './contract'
import type { ActivityGateway, ActivityRecord, ListActivityInput } from './gateway'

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

// No access check: the caller has already read the record.
export const listActivity = (activity: ActivityGateway, input: ListActivityInput) => activity.list(input)
