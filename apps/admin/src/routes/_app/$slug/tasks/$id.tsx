import { createFileRoute } from '@tanstack/react-router'
import { ActivityRecordGroup } from '../../../../features/activity'
import { DocumentsRecordGroup, RemoveDocumentAction } from '../../../../features/documents'
import { RecordLinksGroup } from '../../../../features/record-links'
import { RecordTagsGroup } from '../../../../features/tags'
import { loadTask, TaskNotFound, TaskPage } from '../../../../features/tasks'

// An unknown, foreign or unreadable id is not-found, with a link back to the list (AC-13, AC-25, AC-47). The record
// groups of the task (tags, documents, links, activity) render through `recordGroups`.
export const Route = createFileRoute('/_app/$slug/tasks/$id')({
  loader: ({ context, params }) => loadTask(context.queryClient, params.id),
  notFoundComponent: TaskNotFound,
  component: Task,
})

function Task() {
  const { id, slug } = Route.useParams()
  const { user } = Route.useRouteContext()
  const target = { type: 'task', id: Number(id) } as const
  return (
    <TaskPage
      id={target.id}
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
      slug={slug}
      viewerId={user.id}
    />
  )
}
