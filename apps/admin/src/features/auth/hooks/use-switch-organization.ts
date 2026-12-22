import { useMutation } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { organizationMutations } from '../lib/organization-mutations'

/**
 * Switches the session to another organization of the person and reloads the screen on it: every query was
 * invalidated by the mutation, and the router is invalidated so its guard reads the new active organization and each
 * loader reads the data of the new one. A refused switch (no longer a member) changes nothing.
 */
export function useSwitchOrganization() {
  const router = useRouter()
  const setActive = useMutation(organizationMutations.setActive)
  return async (organizationId: string) => {
    const result = await setActive.mutateAsync(organizationId)
    if (result !== 'refused') await router.invalidate()
  }
}
