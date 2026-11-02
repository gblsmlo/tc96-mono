import { idSchema } from '@tc96/shared/contract/query'
import { z } from 'zod'

// The table-free surface of the records package: what the admin's browser bundle and every cross-cutting contract
// import. The registry is the one package that names the record types; I47 pins this list to the `record_type`
// enum, so a fork that adds a type edits the enum and this list, and the test fails until both agree.
// This file imports only zod.

export const RECORD_TYPES = ['task', 'agenda_entry', 'note', 'document'] as const

// The types whose changes keep a trail (AC-38, AC-61). A document is a record but never a subject: its events go on
// its target's trail. Named here because only the registry may name types; @tc96/activity reads this list.
export const ACTIVITY_SUBJECT_TYPES = [
  'task',
  'agenda_entry',
  'note',
] as const satisfies readonly (typeof RECORD_TYPES)[number][]

// The types a tag may be applied to (AC-41): notes and documents are not tagged. Named here because only the registry
// may name types; @tc96/tags reads this list.
export const TAGGABLE_RECORD_TYPES = [
  'task',
  'agenda_entry',
] as const satisfies readonly (typeof RECORD_TYPES)[number][]

// The record type of a document's own `records` row, and the types a document may be attached to (amendment Out of
// Scope: none on notes). Named here because only the registry may name types; @tc96/documents reads them.
export const DOCUMENT_RECORD_TYPE = 'document' as const satisfies (typeof RECORD_TYPES)[number]
export const DOCUMENT_TARGET_TYPES = [
  'task',
  'agenda_entry',
] as const satisfies readonly (typeof RECORD_TYPES)[number][]

// The types a link may join (AC-42): a task or an agenda entry. Named here because only the registry may name types;
// @tc96/links reads this list.
export const LINKABLE_TYPES = ['task', 'agenda_entry'] as const satisfies readonly (typeof RECORD_TYPES)[number][]

// The types a saved view may be kept on (AC-43): tasks, agenda entries and notes. A document is a record but has no
// list of its own to filter. Named here because only the registry may name types; @tc96/saved-views reads this list.
export const SAVED_VIEW_COLLECTIONS = [
  'task',
  'agenda_entry',
  'note',
] as const satisfies readonly (typeof RECORD_TYPES)[number][]

export const recordTypeSchema = z.enum(RECORD_TYPES)

export const recordRef = z.object({ type: recordTypeSchema, id: idSchema })

export type RecordType = z.infer<typeof recordTypeSchema>
export type RecordRef = z.infer<typeof recordRef>
