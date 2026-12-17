import type { ParsedLocation } from '@tanstack/react-router'
import { getOrganizationsFn } from '../functions/organization.functions'
import { requireOrganization } from '../lib/organization-state'

/**
 * The `beforeLoad` of the private layout, after `authedGuard`: reads the person's organizations on the server and
 * sends someone with none to the onboarding screen. Answers `{ organizations, activeOrganizationId }` for the route
 * context, which the shell's organization switcher reads.
 */
export async function organizationGuard({ location }: { location: ParsedLocation }) {
  return requireOrganization(await getOrganizationsFn(), location.pathname)
}
