import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@tc96/ui/empty'
import { WorkspaceLayout } from '../../../layouts/workspace-layout'
import { TaskCreateForm } from '../components/task-create-form'
import { tasksVocabulary } from '../vocabulary'

/**
 * The screen of an organization with no task yet, inside the workspace layout: what the screen is for, and the form to
 * create the first task. Creating one invalidates the tasks reads, and the list takes this screen's place.
 */
export function TasksEmptyPage() {
  return (
    <WorkspaceLayout description={tasksVocabulary.description} title={tasksVocabulary.title}>
      <Empty data-testid="tasks-empty">
        <EmptyHeader>
          <EmptyTitle>{tasksVocabulary.empty.title}</EmptyTitle>
          <EmptyDescription>{tasksVocabulary.empty.description}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <TaskCreateForm />
        </EmptyContent>
      </Empty>
    </WorkspaceLayout>
  )
}
