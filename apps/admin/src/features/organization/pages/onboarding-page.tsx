import { WorkspaceLayout } from '../../../layouts/workspace-layout'
import { OrganizationCreateForm } from '../components/organization-create-form'
import { organizationVocabulary } from '../vocabulary'

/**
 * The onboarding screen (`/onboarding`): where a person who belongs to no organization lands after signing in, and
 * where anyone creates another one later. It asks only for the name.
 */
export function OnboardingPage() {
  return (
    <WorkspaceLayout
      description={organizationVocabulary.onboarding.description}
      title={organizationVocabulary.onboarding.title}
    >
      <OrganizationCreateForm />
    </WorkspaceLayout>
  )
}
