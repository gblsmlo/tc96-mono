import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@tc96/ui/empty'
import { vocabulary } from '../../../config/vocabulary'
import { WorkspaceLayout } from '../../../layouts/workspace-layout'
import { TaskCreateForm } from '../components/task-create-form'

/**
 * The screen of an organization with no task yet, inside the workspace layout: what the screen is for, and the form to
 * create the first task. `onCreated` reloads the tasks, and the list takes this screen's place.
 */
export function TasksEmptyPage({ onCreated }: { onCreated: () => void }) {
  return (
    <WorkspaceLayout description={vocabulary.tasks.description} title={vocabulary.tasks.title}>
      <Empty data-testid="tasks-empty">
        <EmptyHeader>
          <EmptyTitle>{vocabulary.tasks.empty.title}</EmptyTitle>
          <EmptyDescription>{vocabulary.tasks.empty.description}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <TaskCreateForm onCreated={onCreated} />
        </EmptyContent>
      </Empty>
    </WorkspaceLayout>
  )
}
