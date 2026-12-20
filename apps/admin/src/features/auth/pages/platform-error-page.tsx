import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { Button } from '@tc96/ui/button'
import { vocabulary } from '../../../config/vocabulary'
import { PageLayout } from '../../../layouts/page-layout'
import { platformQueries } from '../lib/platform-queries'
import { platformVocabulary } from '../vocabulary'

/**
 * The platform screen with nothing to show: refused to whoever is not a platform admin, a state that says so (the
 * role of an organization grants nothing here); a failure of the api offers to try again.
 */
export function PlatformErrorPage({ failure }: { failure: 'refused' | 'failed' }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const reload = async () => {
    await queryClient.invalidateQueries({ queryKey: platformQueries.all, refetchType: 'none' })
    await router.invalidate()
  }

  if (failure === 'refused') {
    return (
      <PageLayout title={vocabulary.access.title}>
        <div className="space-y-3" data-testid="no-permission">
          <p role="status">{platformVocabulary.forbidden}</p>
          <p>{platformVocabulary.newSession}</p>
        </div>
      </PageLayout>
    )
  }
  return (
    <PageLayout title={platformVocabulary.title}>
      <p role="alert">{platformVocabulary.failed}</p>
      <Button onClick={reload} type="button" variant="outline">
        {vocabulary.access.retry}
      </Button>
    </PageLayout>
  )
}
