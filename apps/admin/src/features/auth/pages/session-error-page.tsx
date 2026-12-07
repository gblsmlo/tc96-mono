import { useRouter } from '@tanstack/react-router'
import { Button } from '@tc96/ui/button'
import { vocabulary } from '../../../config/vocabulary'
import { WorkspaceLayout } from '../../../layouts/workspace-layout'
import { authVocabulary } from '../vocabulary'

/**
 * The error boundary of the private routes: the session could not be read for a reason other than a missing one (the
 * api failed, was unreachable or too slow). No redirect to the sign-in, since the visitor may still be signed in, and
 * a way to try again, which clears the boundary and reloads the route.
 */
export function SessionErrorPage({ reset }: { reset: () => void }) {
  const router = useRouter()
  const retry = () => {
    reset()
    void router.invalidate()
  }

  return (
    <WorkspaceLayout title={authVocabulary.session.title}>
      <p data-testid="session-error" role="alert">
        {authVocabulary.session.failed}
      </p>
      <Button onClick={retry} type="button" variant="outline">
        {vocabulary.access.retry}
      </Button>
    </WorkspaceLayout>
  )
}
