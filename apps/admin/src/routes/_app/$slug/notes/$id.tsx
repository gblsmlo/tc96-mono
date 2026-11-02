import { createFileRoute, notFound } from '@tanstack/react-router'
import { ActivityRecordGroup } from '../../../../features/activity'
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

// The note page has no record-group slot (it keeps an action slot for L4j), so its trail sits under the page, in the
// page's own column. A note takes no tags, documents or links (AC-41, AC-42, amendment Out of Scope).
function Note() {
  const { user } = Route.useRouteContext()
  const id = parseRecordId(Route.useParams().id)
  if (id === null) throw notFound()
  return (
    <>
      <NotePage id={id} userId={user.id} />
      <div className="mx-auto w-full max-w-3xl pb-4">
        <ActivityRecordGroup target={{ type: 'note', id }} />
      </div>
    </>
  )
}
