import { mutationOptions } from '@tanstack/react-query'
import type { Role } from '@tc96/auth-schemas/access'
import {
  cancelInvitationFn,
  createOrganizationFn,
  inviteMemberFn,
  setActiveOrganizationFn,
} from '../functions/organization.functions'
import { organizationQueries } from './organization-queries'

/**
 * The organization writes, one server function each. Creating or switching an organization changes what every screen
 * shows, so a success invalidates every query of the cache, not only the capability's; the caller also invalidates
 * the router, whose guard holds the organizations. An invitation written invalidates the capability's reads; a refusal
 * invalidates nothing.
 */
export const organizationMutations = {
  create: mutationOptions({
    mutationKey: ['organization', 'create'],
    mutationFn: (name: string) => createOrganizationFn({ data: { name } }),
    onSuccess: (result, _input, _onMutateResult, { client }) =>
      'refused' in result ? undefined : client.invalidateQueries(),
  }),
  setActive: mutationOptions({
    mutationKey: ['organization', 'set-active'],
    mutationFn: (organizationId: string) => setActiveOrganizationFn({ data: { organizationId } }),
    onSuccess: (result, _input, _onMutateResult, { client }) =>
      result === 'refused' ? undefined : client.invalidateQueries(),
  }),
  invite: mutationOptions({
    mutationKey: ['organization', 'invite'],
    mutationFn: (input: { email: string; role: Role }) => inviteMemberFn({ data: input }),
    onSuccess: (result, _input, _onMutateResult, { client }) =>
      result.ok ? client.invalidateQueries({ queryKey: organizationQueries.all }) : undefined,
  }),
  cancelInvitation: mutationOptions({
    mutationKey: ['organization', 'cancel-invitation'],
    mutationFn: (invitationId: string) => cancelInvitationFn({ data: { invitationId } }),
    onSuccess: (result, _input, _onMutateResult, { client }) =>
      result.ok ? client.invalidateQueries({ queryKey: organizationQueries.all }) : undefined,
  }),
}
