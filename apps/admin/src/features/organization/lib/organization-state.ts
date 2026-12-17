import { redirect } from '@tanstack/react-router'
import { ONBOARDING_PATH } from '../../../config/constants'

/** An organization the signed-in person belongs to, as the admin shows it. */
export type OrganizationSummary = { id: string; name: string; slug: string }

/**
 * The organizations of the signed-in person and the one the session works on. `activeOrganizationId` is `null` when
 * the session has none, as for someone who has just signed up.
 */
export type OrganizationState = { organizations: OrganizationSummary[]; activeOrganizationId: string | null }

/**
 * The guard of the private routes, after the session: a person who belongs to no organization is sent to the
 * onboarding screen, which creates the first one, instead of a screen answering "Sem permissão". Whoever has one
 * reaches every page, the onboarding screen included, where a later organization is created. A pure function, so the
 * route's `beforeLoad` only reads the state and passes it here.
 */
export function requireOrganization(state: OrganizationState, pathname: string): OrganizationState {
  if (state.organizations.length === 0 && pathname !== ONBOARDING_PATH) throw redirect({ to: ONBOARDING_PATH })
  return state
}
