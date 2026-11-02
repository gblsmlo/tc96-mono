import { useSuspenseQuery } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { StateSurface } from '@tc96/patterns'
import { Button, buttonVariants } from '@tc96/ui/button'
import { useState } from 'react'
import { PermissionSurface } from '../../core'
import { SavedViewsPicker } from '../../saved-views'
import { type CreateNote, useCreateNote } from '../api/notes-mutations'
import { notesListQueryOptions } from '../api/notes-queries'
import { EMPTY_NOTE_BODY, NOTES_PAGE_SIZE } from '../config/messages'
import { notesSavedView } from '../route/saved-view'
import { NoteForm } from './note-form'

/**
 * The notes of the workspace, most recently changed first, a page at a time. Every member reads. The api sends no
 * total, so a page that comes back full may have a next one. A new note is created from "Nova nota" and opens at once.
 */
export function NotesPage({ slug, page, create }: { slug: string; page: number; create?: CreateNote }) {
  const query = { limit: NOTES_PAGE_SIZE, offset: (page - 1) * NOTES_PAGE_SIZE }
  const { data: notes } = useSuspenseQuery(notesListQueryOptions(query))
  const [creating, setCreating] = useState(false)
  const [denied, setDenied] = useState(false)
  const createNote = useCreateNote(create)
  const navigate = useNavigate()

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-semibold text-xl">Notas</h1>
        <Button onClick={() => setCreating(true)} type="button">
          Nova nota
        </Button>
      </header>

      <SavedViewsPicker
        collection={notesSavedView.collection}
        current={notesSavedView.toConfiguration()}
        onApply={() => navigate({ to: '/$slug/notes', params: { slug }, search: notesSavedView.toSearch() })}
      />

      {denied ? (
        <PermissionSurface />
      ) : creating ? (
        <section aria-label="Nova nota" className="rounded-xl border p-4">
          <NoteForm
            defaultValues={{ title: '', body: EMPTY_NOTE_BODY }}
            onDenied={() => setDenied(true)}
            onSubmit={async (input) => {
              const note = await createNote.mutateAsync(input)
              await navigate({ to: '/$slug/notes/$id', params: { slug, id: String(note.id) } })
            }}
            submitLabel="Criar nota"
          />
        </section>
      ) : null}

      {notes.length === 0 ? (
        <StateSurface
          description={page > 1 ? 'Volte para a página anterior.' : 'Crie uma nota para vê-la aqui.'}
          kind="empty"
          title="Nenhuma nota por aqui"
        />
      ) : (
        <ul className="flex flex-col divide-y rounded-xl border">
          {notes.map((note) => (
            <li className="p-4" key={note.id}>
              <Link className="font-medium" params={{ slug, id: String(note.id) }} to="/$slug/notes/$id">
                {note.title}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <nav aria-label="Páginas" className="flex items-center justify-between gap-2">
        {page > 1 ? (
          <Link
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
            params={{ slug }}
            search={{ page: page - 1 }}
            to="/$slug/notes"
          >
            Página anterior
          </Link>
        ) : (
          <span />
        )}
        {notes.length === NOTES_PAGE_SIZE ? (
          <Link
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
            params={{ slug }}
            search={{ page: page + 1 }}
            to="/$slug/notes"
          >
            Próxima página
          </Link>
        ) : null}
      </nav>
    </div>
  )
}
