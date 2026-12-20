import { forbiddenProblem } from '@tc96/auth-api'
import type { CreateUserRefusal, RemoveMemberRefusal, UpdateUserRefusal } from '@tc96/users/contract'
import { type Problem, problem } from '../../utils/problem'

/** A refusal of the users contract, or a member that is not found. */
export type UsersRefusal = CreateUserRefusal | UpdateUserRefusal | RemoveMemberRefusal | 'not-found'

/** What the refused request named: the user, the action on it and, for a create, the email sent. */
export type RefusalContext = { id?: number; action?: 'update' | 'delete'; email?: string }

/** One status per refusal (DF-MONO-06). */
const STATUS = {
  'not-found': 404,
  'not-member': 404,
  'email-taken': 409,
  self: 409,
  'last-owner': 409,
  'owner-only': 403,
  'actor-not-member': 403,
} as const satisfies Record<UsersRefusal, number>

type Forbidden = ReturnType<typeof forbiddenProblem>

/** The status and body of one refusal, so a route's `status()` only sees the statuses its own refusals answer. */
export type UsersProblem<R extends UsersRefusal> = R extends UsersRefusal
  ? { status: (typeof STATUS)[R]; body: (typeof STATUS)[R] extends 403 ? Forbidden : Problem }
  : never

function body(refusal: UsersRefusal, { id, action = 'update', email }: RefusalContext): Problem | Forbidden {
  switch (refusal) {
    case 'not-found':
    case 'not-member':
      return problem(404, 'User not found', { detail: `No user with id ${id}` })
    case 'email-taken':
      return problem(409, 'Email already in use', { detail: email })
    case 'self':
      return problem(409, 'Cannot remove yourself', {
        detail: 'Leave the organization through POST /api/auth/organization/leave instead',
      })
    case 'last-owner':
      return problem(409, 'Last owner', {
        detail: `User ${id} is the only owner of the organization; make another member owner first`,
      })
    // Better Auth's rule for its own remove-member: only an owner acts on an owner. The caller holds
    // `user:<action>`, just not on this member, so the 403 names the action on an owner.
    case 'owner-only':
      return forbiddenProblem({ reason: 'missing-permission', permission: `user:${action} on an owner` })
    // The actor left the organization between the permission check and the locked read.
    case 'actor-not-member':
      return forbiddenProblem({ reason: 'missing-permission', permission: `user:${action}` })
  }
}

/** The Problem Details answer of a refusal, with its status. */
export function usersProblem<R extends UsersRefusal>(refusal: R, context: RefusalContext = {}): UsersProblem<R> {
  return { status: STATUS[refusal], body: body(refusal, context) } as UsersProblem<R>
}
