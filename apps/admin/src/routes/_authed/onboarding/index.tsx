import { createFileRoute } from '@tanstack/react-router'
import { OnboardingPage } from '../../../features/organization'

export const Route = createFileRoute('/_authed/onboarding/')({
  component: OnboardingPage,
})
