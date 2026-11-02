import type { RecordRef } from '@tc96/records/contract/query'

/** The record a link hangs on: a task or an agenda entry (the registry's `LINKABLE_TYPES`). */
export type LinkTarget = RecordRef

/** A record the picker offers as the other end of a link. */
export type LinkCandidate = RecordRef & { title: string }
