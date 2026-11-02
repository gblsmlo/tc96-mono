import { createFileRoute, notFound } from '@tanstack/react-router'
import { ActivityRecordGroup } from '../../../../features/activity'
import { AgendaEntryPage, AgendaNotFound, agendaEntryQueryOptions, parseRecordId } from '../../../../features/agenda'
import { DocumentsRecordGroup, RemoveDocumentAction } from '../../../../features/documents'
import { RecordLinksGroup } from '../../../../features/record-links'
import { RecordTagsGroup } from '../../../../features/tags'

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
  const target = { type: 'agenda_entry', id } as const
  return (
    <AgendaEntryPage
      id={id}
      recordGroups={
        <div className="flex flex-col gap-8">
          <RecordTagsGroup target={target} />
          <DocumentsRecordGroup
            rowAction={(document) => <RemoveDocumentAction document={document} viewerId={user.id} />}
            target={target}
          />
          <RecordLinksGroup target={target} />
          <ActivityRecordGroup target={target} />
        </div>
      }
      userId={user.id}
    />
  )
}
