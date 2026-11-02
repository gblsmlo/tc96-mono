import { createFileRoute, notFound } from '@tanstack/react-router'
import { DocumentsRecordGroup, RemoveDocumentAction } from '../../../../features/documents'
import { AgendaEntryPage, AgendaNotFound, agendaEntryQueryOptions, parseRecordId } from '../../../../features/agenda'

// An id that is not a record id, an unknown id and another workspace's id are the same screen: not found, with the
// way back to the agenda (AC-47). A cancelled entry is not "absent": the api answers it, and the page shows it.
export const Route = createFileRoute('/_app/$slug/agenda/$id')({
  loader: async ({ context, params }) => {
    const id = parseRecordId(params.id)
    if (id === null) throw notFound()
    const entry = await context.queryClient.query({ ...agendaEntryQueryOptions(id), staleTime: 'static' })
    if (entry === null) throw notFound()
  },
  notFoundComponent: AgendaNotFound,
  component: AgendaEntry,
})

function AgendaEntry() {
  const { user } = Route.useRouteContext()
  const id = parseRecordId(Route.useParams().id)
  if (id === null) throw notFound()
  return (
    <AgendaEntryPage
      id={id}
      recordGroups={
        <DocumentsRecordGroup
          rowAction={(document) => <RemoveDocumentAction document={document} viewerId={user.id} />}
          target={{ type: 'agenda_entry', id }}
        />
      }
      userId={user.id}
    />
  )
}
