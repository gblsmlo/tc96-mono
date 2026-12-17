import { queryOptions } from '@tanstack/react-query'
import { listInvitationsFn } from '../functions/organization.functions'

/**
 * The organization reads, one key and one server function each, shared by the route's loader and the route page.
 * A mutation invalidates `all`.
 */
export const organizationQueries = {
  all: ['organization'] as const,
  invitations: () => queryOptions({ queryKey: ['organization', 'invitations'], queryFn: () => listInvitationsFn() }),
}
