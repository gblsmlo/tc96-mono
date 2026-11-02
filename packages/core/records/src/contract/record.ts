import type { Database } from '@tc96/database'
import { recordType } from '@tc96/database/schemas'
import { idParam, idSchema } from '@tc96/shared/contract/query'
import { z } from 'zod'

// What every cross-cutting package knows about a record: its type and id. The list of types is the
// database's enum (ADR-0002 §1); no name of a type is written here.

export const recordTypeSchema = z.enum(recordType.enumValues)

export const recordRef = z.object({ type: recordTypeSchema, id: idSchema })

// A record named in a path, where the id is a string.
export const recordRefParams = z.object({ type: recordTypeSchema, id: idParam })

export type RecordType = z.infer<typeof recordTypeSchema>
export type RecordRef = z.infer<typeof recordRef>

// The workspace and the user a request runs for, taken from the session only (ADR-0001 §3, §5).
export type Scope = { organizationId: number; userId: number }

// What a domain package answers for the cross-cutting ones: the titles of a batch of its records, and
// which of them the user may read. The api's composition root builds one per record type.
export type RecordAdapter = {
  titles(db: Database, scope: Scope, ids: number[]): Promise<Map<number, string>>
  readable(db: Database, scope: Scope, ids: number[]): Promise<Set<number>>
}
