import { mutationOptions } from '@tanstack/react-query'
import { isForbidden } from '../../core'
import { updateUserFn } from '../functions/users.functions'
import { usersQueries } from './users-queries'

/**
 * The users writes, one server function each. A saved change invalidates every users read, and the mutation stays
 * pending until the active read is back; an expected refusal (403, a user who is not a member) invalidates nothing.
 */
export const usersMutations = {
  update: mutationOptions({
    mutationKey: ['users', 'update'],
    mutationFn: (input: { id: number; name: string }) => updateUserFn({ data: input }),
    onSuccess: (result, _input, _onMutateResult, { client }) =>
      result === 'not-found' || isForbidden(result)
        ? undefined
        : client.invalidateQueries({ queryKey: usersQueries.all }),
  }),
}
