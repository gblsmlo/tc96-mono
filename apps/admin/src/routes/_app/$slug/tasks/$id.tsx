import { createFileRoute } from '@tanstack/react-router'
import { DocumentsRecordGroup, RemoveDocumentAction } from '../../../../features/documents'
import { loadTask, TaskNotFound, TaskPage } from '../../../../features/tasks'

// An unknown, foreign or unreadable id is not-found, with a link back to the list (AC-13, AC-25, AC-47). The record
// groups of the task (documents, activity, links, tags) render through `recordGroups`.
export const Route = createFileRoute('/_app/$slug/tasks/$id')({
  loader: ({ context, params }) => loadTask(context.queryClient, params.id),
  notFoundComponent: TaskNotFound,
  component: Task,
})

function Task() {
  const { id, slug } = Route.useParams()
  const { user } = Route.useRouteContext()
  return (
    <TaskPage
      id={Number(id)}
      recordGroups={
        <DocumentsRecordGroup
          rowAction={(document) => <RemoveDocumentAction document={document} viewerId={user.id} />}
          target={{ type: 'task', id: Number(id) }}
        />
      }
      slug={slug}
      viewerId={user.id}
    />
  )
}
