import { Alert, AlertDescription, AlertTitle } from '@tc96/ui/alert'
import { Button } from '@tc96/ui/button'
import { ROUTES } from '../../../config/constants'
import { vocabulary } from '../../../config/vocabulary'
import { WorkspaceLayout } from '../../../layouts/workspace-layout'
import type { TasksFailure } from '../lib/tasks-requests'

type TaskErrorPageProps = {
  failure: TasksFailure
  /** Asks again: offered only when the failure may pass on its own (the api down, the network). */
  onRetry?: () => void
}

/**
 * The screen of a tasks request that failed, inside the workspace layout: why, in the person's words, and the one way
 * out that fits. No session leads to the sign-in; a task that is not of the organization leads back to the list; a
 * failure of the api or the network offers to try again.
 */
export function TaskErrorPage({ failure, onRetry }: TaskErrorPageProps) {
  return (
    <WorkspaceLayout title={vocabulary.tasks.title}>
      <Alert data-testid="task-error" role="alert" variant="error">
        <AlertTitle>{vocabulary.tasks.error.title}</AlertTitle>
        <AlertDescription>{vocabulary.tasks.error[failure]}</AlertDescription>
      </Alert>
      {failure === 'signed-out' ? <a href={ROUTES.signIn}>{vocabulary.tasks.error.signIn}</a> : null}
      {failure === 'not-found' ? <a href={ROUTES.tasks}>{vocabulary.tasks.back}</a> : null}
      {failure === 'failed' && onRetry ? (
        <Button onClick={onRetry} variant="outline">
          {vocabulary.tasks.error.retry}
        </Button>
      ) : null}
    </WorkspaceLayout>
  )
}
