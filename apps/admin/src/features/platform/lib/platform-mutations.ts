import { mutationOptions } from '@tanstack/react-query'
import { banUserFn, unbanUserFn } from '../functions/platform.functions'
import { platformQueries } from './platform-queries'

/** The platform writes. A success invalidates the platform read; a refusal nothing. */
export const platformMutations = {
  ban: mutationOptions({
    mutationKey: ['platform', 'ban'],
    mutationFn: (userId: string) => banUserFn({ data: { userId } }),
    onSuccess: (result, _input, _onMutateResult, { client }) =>
      result.ok ? client.invalidateQueries({ queryKey: platformQueries.all }) : undefined,
  }),
  unban: mutationOptions({
    mutationKey: ['platform', 'unban'],
    mutationFn: (userId: string) => unbanUserFn({ data: { userId } }),
    onSuccess: (result, _input, _onMutateResult, { client }) =>
      result.ok ? client.invalidateQueries({ queryKey: platformQueries.all }) : undefined,
  }),
}
