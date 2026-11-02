import { createFileRoute } from '@tanstack/react-router'
import { getOnboardingFn } from '../features/auth'
import { unwrap } from '../features/core'
import { OnboardingPage } from '../features/workspaces'

// Outside `_app`, which would send a user with no workspace right back here. The guard lets only that user in.
export const Route = createFileRoute('/onboarding')({
  beforeLoad: async ({ location }) => {
    unwrap(await getOnboardingFn({ data: { path: location.href } }))
  },
  component: OnboardingPage,
})
