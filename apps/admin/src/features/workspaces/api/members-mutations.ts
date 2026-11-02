import { type QueryClient, useMutation, useQueryClient } from '@tanstack/react-query'
import type { MemberResponse } from '@tc96/workspaces/contract'
import type { MemberRole } from '@tc96/workspaces/contract/query'
import { unwrap } from '../../core'
import { archiveMemberFn, changeMemberRoleFn, unarchiveMemberFn } from './members-functions'
import { membersKeys } from './members-keys'

export type ChangeMemberRole = (input: { id: number; role: MemberRole }) => Promise<MemberResponse>
export type MemberAction = (input: { id: number }) => Promise<MemberResponse>

/** The cached list with the answered member swapped in; nothing when the list is not cached (TSQ-MUT-08, -09). */
function replaceMember(queryClient: QueryClient, member: MemberResponse) {
  queryClient.setQueryData<MemberResponse[]>(membersKeys.list(), (members) =>
    members?.map((current) => (current.id === member.id ? member : current)),
  )
}

/**
 * Every member write answers the member in full: it replaces the row in the cached list at once, and the feature's
 * keys are marked stale and refetched, since a role or an archive may change what the api allows next (TSQ-MUT-07).
 * The callback returns the invalidation (TSQ-MUT-02).
 */
function useMemberWrite<Input>(write: (input: Input) => Promise<MemberResponse>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: write,
    onSuccess: (member) => {
      replaceMember(queryClient, member)
      return queryClient.invalidateQueries({ queryKey: membersKeys.all })
    },
  })
}

export function useChangeMemberRole(
  change: ChangeMemberRole = async (data) => unwrap(await changeMemberRoleFn({ data })),
) {
  return useMemberWrite(change)
}

export function useArchiveMember(archive: MemberAction = async (data) => unwrap(await archiveMemberFn({ data }))) {
  return useMemberWrite(archive)
}

export function useUnarchiveMember(
  unarchive: MemberAction = async (data) => unwrap(await unarchiveMemberFn({ data })),
) {
  return useMemberWrite(unarchive)
}
