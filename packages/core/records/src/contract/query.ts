import { z } from 'zod'

// The table-free surface of the records package: what the admin's browser bundle and every cross-cutting contract
// import. The registry is the one package that names the record types; I47 pins this list to the `record_type`
// enum, so a fork that adds a type edits the enum and this list, and the test fails until both agree.
// This file imports only zod.

export const RECORD_TYPES = ['task', 'agenda_entry', 'note', 'document'] as const

export const recordTypeSchema = z.enum(RECORD_TYPES)

export const recordRef = z.object({ type: recordTypeSchema, id: z.number().int().positive() })

export type RecordType = z.infer<typeof recordTypeSchema>
export type RecordRef = z.infer<typeof recordRef>
