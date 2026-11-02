import { useSuspenseQuery } from '@tanstack/react-query'
import { Link, notFound, useParams } from '@tanstack/react-router'
import { buttonVariants } from '@tc96/ui/button'
import { type ReactNode, useState } from 'react'
import { PermissionSurface } from '../../core'
import { type DeleteNote, type UpdateNote, useUpdateNote } from '../api/notes-mutations'
import { noteQueryOptions } from '../api/notes-queries'
import { NoteBody } from './note-body'
import { NoteDeleteAction } from './note-delete-action'
import { NoteForm } from './note-form'

type NotePageProps = {
  id: number
  /** The signed-in user: only the note's author gets the editor (AC-60). */
  userId: number
  /** The action slot: L4j fills it with the delete action. */
  actions?: ReactNode
  /** Replaceable in a test; the default is the server function. */
  update?: UpdateNote
  remove?: DeleteNote
}

/**
 * One note. Every member reads it, with its formatting as it was saved (AC-31); its author gets the editor and a
 * save button instead, and a 403 to the save shows the permission surface (the api stays the authority, AC-60). An
 * absent note is the route's not-found surface (AC-47).
 */
export function NotePage({ id, userId, actions, update, remove }: NotePageProps) {
  const { data: note } = useSuspenseQuery(noteQueryOptions(id))
  const [denied, setDenied] = useState(false)
  const updateNote = useUpdateNote(id, update)
  const { slug = '' } = useParams({ strict: false })

  if (!note) throw notFound()
  if (denied) return <PermissionSurface />

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link className={buttonVariants({ variant: 'ghost', size: 'sm' })} params={{ slug }} to="/$slug/notes">
          Voltar para as notas
        </Link>
        <div className="flex items-center gap-2" data-slot="note-actions">
          {actions}
          {note.ownerUserId === userId ? (
            <NoteDeleteAction id={id} onDenied={() => setDenied(true)} remove={remove} slug={slug} />
          ) : null}
        </div>
      </div>

      {note.ownerUserId === userId ? (
        <NoteForm
          defaultValues={{ title: note.title, body: note.body }}
          onDenied={() => setDenied(true)}
          onSubmit={(input) => updateNote.mutateAsync(input)}
          submitLabel="Salvar"
        />
      ) : (
        <article className="flex flex-col gap-4">
          <h1 className="font-semibold text-xl">{note.title}</h1>
          <NoteBody body={note.body} />
        </article>
      )}
    </div>
  )
}
