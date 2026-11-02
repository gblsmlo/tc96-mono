import { queryOptions } from '@tanstack/react-query'
import { unwrap } from '../../core'
import { getNoteFn, listNotesFn } from './notes-functions'
import { type NotesPageQuery, notesKeys } from './notes-keys'

/** A page of notes. The default `staleTime` (30 s) applies; a write to a note invalidates `notesKeys.lists()`. */
export const notesListQueryOptions = (query: NotesPageQuery) =>
  queryOptions({
    queryKey: notesKeys.list(query),
    queryFn: async () => unwrap(await listNotesFn({ data: query })),
  })

/** One note. Absent (404) is `null`, which the route turns into its not-found surface (TSQ-BASE-04). */
export const noteQueryOptions = (id: number) =>
  queryOptions({
    queryKey: notesKeys.detail(id),
    queryFn: async () => unwrap(await getNoteFn({ data: { id } })),
  })
