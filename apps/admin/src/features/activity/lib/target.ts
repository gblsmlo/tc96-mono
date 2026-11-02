import type { RecordRef } from '@tc96/records/contract/query'

/** The record whose trail is read: a task, an agenda entry or a note. A document's events sit on its target's trail. */
export type ActivityTarget = RecordRef
