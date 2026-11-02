import { createFileRoute, notFound } from '@tanstack/react-router'
import { NotePage, NotesNotFound, noteQueryOptions, parseRecordId } from '../../../../features/notes'

// An id that is not a record id, an unknown id and another workspace's id are the same screen: not found, with the
// way back to the notes (AC-47).
export const Route = createFileRoute('/_app/$slug/notes/$id')({
  loader: async ({ context, params }) => {
    const id = parseRecordId(params.id)
    if (id === null) throw notFound()
    const note = await context.queryClient.query({ ...noteQueryOptions(id), staleTime: 'static' })
    if (note === null) throw notFound()
  },
  notFoundComponent: NotesNotFound,
  component: Note,
})

function Note() {
  const { user } = Route.useRouteContext()
  const id = parseRecordId(Route.useParams().id)
  if (id === null) throw notFound()
  return <NotePage id={id} userId={user.id} />
}
