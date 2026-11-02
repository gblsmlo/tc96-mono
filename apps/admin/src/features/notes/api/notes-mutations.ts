import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { CreateNoteInput, UpdateNoteInput } from '@tc96/notes/contract/query'
import { activityKeys } from '../../activity'
import { toProblem, unwrap } from '../../core'
import type { NoteRecord } from './note-record'
import { createNoteFn, deleteNoteFn, updateNoteFn } from './notes-functions'
import { notesKeys } from './notes-keys'

export type CreateNote = (input: CreateNoteInput) => Promise<NoteRecord>
export type UpdateNote = (input: UpdateNoteInput) => Promise<NoteRecord>
export type DeleteNote = () => Promise<void>

/**
 * The delete write: the note and every list go stale (ADR-0005 §4). The note's own entry is only marked, never
 * refetched, since its address now answers 404 and the page is about to leave it; the lists refetch when next
 * shown. Navigating to the list belongs to the `mutate` call (TSQ-MUT-03). The write is a parameter so a test can
 * replace the server function.
 */
export function useDeleteNote(
  id: number,
  remove: DeleteNote = async () => {
    unwrap(await deleteNoteFn({ data: { id } }))
  },
) {
  const queryClient = useQueryClient()
  const refreshGone = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: notesKeys.detail(id), refetchType: 'none' }),
      queryClient.invalidateQueries({ queryKey: notesKeys.lists() }),
    ])
  return useMutation({
    mutationFn: remove,
    onSuccess: refreshGone,
    // A 404 says the note is already gone (another tab, another session): the lists are out of date too. The note's own
    // entry is only marked, never refetched, so the page keeps showing its "A nota não existe mais." line (AC-62).
    onError: (error) => (toProblem(error).status === 404 ? refreshGone() : undefined),
  })
}

/**
 * The create write: a new note joins every page of the list, so every list is invalidated, and the callback returns
 * the invalidation (TSQ-MUT-02). Navigating to the new note belongs to the `mutate` call (TSQ-MUT-03). The write is
 * a parameter so a test can replace the server function.
 */
export function useCreateNote(create: CreateNote = async (data) => unwrap(await createNoteFn({ data }))) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: create,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notesKeys.lists() }),
  })
}

/**
 * A change to a note leaves stale the note itself, which the api just answered in full (written to the cache and
 * only marked stale, with no second request), and every list, since the title and the order change (TSQ-MUT-07).
 */
export function useUpdateNote(
  id: number,
  update: UpdateNote = async (changes) => unwrap(await updateNoteFn({ data: { id, changes } })),
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: update,
    onSuccess: (note) => {
      queryClient.setQueryData(notesKeys.detail(id), note)
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: notesKeys.detail(id), refetchType: 'none' }),
        queryClient.invalidateQueries({ queryKey: notesKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: activityKeys.record({ type: 'note', id }) }),
      ])
    },
  })
}
