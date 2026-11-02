import { agendaAdapter } from '@tc96/agenda'
import { createDocumentAdapter } from '@tc96/documents'
import { noteAdapter } from '@tc96/notes'
import type { RecordAdapter, RecordType } from '@tc96/records'
import {
  ACTIVITY_SUBJECT_TYPES,
  LINKABLE_TYPES,
  SAVED_VIEW_COLLECTIONS,
  TAGGABLE_RECORD_TYPES,
} from '@tc96/records/contract/query'
import { taskAdapter } from '@tc96/tasks'

/**
 * The adapter registry: one `RecordAdapter` per record type, answering for the cross-cutting routes which records the
 * caller may read and what they are called (ADR-0002 §5). The mapped type is the guard: a type added to the
 * `record_type` enum without an adapter here fails `bun run typecheck`.
 */
export type Adapters = { [K in RecordType]: RecordAdapter }

/** Built once by the composition root (`index.ts`); a test builds its own with the same function. */
export const createAdapters = (): Adapters => {
  const targets = { task: taskAdapter, agenda_entry: agendaAdapter }
  return {
    ...targets,
    note: noteAdapter,
    // A document is as readable as its target, which only the targets' adapters know.
    document: createDocumentAdapter(targets),
  }
}

/** The declared subsets of the registry: which types each cross-cutting route serves. */
export const recordSubsets = {
  activitySubjects: ACTIVITY_SUBJECT_TYPES,
  taggable: TAGGABLE_RECORD_TYPES,
  linkable: LINKABLE_TYPES,
  viewCollections: SAVED_VIEW_COLLECTIONS,
} as const
