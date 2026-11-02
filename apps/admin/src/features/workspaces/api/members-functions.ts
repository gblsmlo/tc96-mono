import { createServerFn } from '@tanstack/react-start'
import { getRequestHeader } from '@tanstack/react-start/server'
import type { MemberResponse } from '@tc96/workspaces/contract'
import { memberParams, memberRoleInput } from '@tc96/workspaces/contract/query'
import { z } from 'zod'
import { type Settled, settle } from '../../core'
import { createApiClient, serverEnv } from '../../core/server'

// The members' server functions (ADR-0005 §5). The api decides who may act on whom (AC-22, AC-55); the admin only
// validates the shape. There is no delete: a member is archived, never removed (AC-19).

const client = () => createApiClient(getRequestHeader('cookie'), serverEnv().API_URL)

/** The workspace's members, archived ones included. */
export const listMembersFn = createServerFn({ method: 'GET' }).handler(async (): Promise<Settled<MemberResponse[]>> =>
  settle(await client().members.get()),
)

export const changeMemberRoleFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: memberParams.shape.id, role: memberRoleInput.shape.role }))
  .handler(async ({ data }): Promise<Settled<MemberResponse>> =>
    settle(await client().members({ id: data.id }).role.patch({ role: data.role })),
  )

export const archiveMemberFn = createServerFn({ method: 'POST' })
  .validator(memberParams)
  .handler(async ({ data }): Promise<Settled<MemberResponse>> =>
    settle(await client().members({ id: data.id }).archive.post()),
  )

export const unarchiveMemberFn = createServerFn({ method: 'POST' })
  .validator(memberParams)
  .handler(async ({ data }): Promise<Settled<MemberResponse>> =>
    settle(await client().members({ id: data.id }).unarchive.post()),
  )
