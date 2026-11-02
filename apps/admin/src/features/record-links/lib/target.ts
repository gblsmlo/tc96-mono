import { LINKABLE_TYPES, type RecordRef } from '@tc96/records/contract/query'

/** The record a link hangs on: a task or an agenda entry (the registry's `LINKABLE_TYPES`). */
export type LinkTarget = RecordRef

/** A record the picker offers as the other end of a link. */
export type LinkCandidate = RecordRef & { title: string }

/** One of the registry's linkable types, the only keys of the group's labels and routes. */
export type LinkableType = (typeof LINKABLE_TYPES)[number]

export const isLinkableType = (value: string): value is LinkableType =>
  (LINKABLE_TYPES as readonly string[]).includes(value)
