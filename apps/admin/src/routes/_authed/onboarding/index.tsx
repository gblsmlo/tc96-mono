import { createFileRoute } from '@tanstack/react-router'
import { OnboardingPage } from '../../../features/auth'

export const Route = createFileRoute('/_authed/onboarding/')({
  component: OnboardingPage,
})
