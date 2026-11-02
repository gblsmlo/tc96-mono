import { createFileRoute } from '@tanstack/react-router'
import { PreferencesPage } from '../../../../features/preferences'

export const Route = createFileRoute('/_app/$slug/settings/preferences')({
  component: PreferencesPage,
})
