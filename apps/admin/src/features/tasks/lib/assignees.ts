import type { MemberResponse } from '@tc96/workspaces/contract'

export type Assignee = { userId: number; name: string }

/** The people a task may be given to: the workspace's members whose membership is not archived (AC-24). */
export const activeAssignees = (members: readonly MemberResponse[]): Assignee[] =>
  members.filter((member) => !member.archivedAt).map((member) => ({ userId: member.user.id, name: member.user.name }))

/** The name to show for an assignee, archived members included, since a task keeps its assignee's history. */
export const assigneeName = (members: readonly MemberResponse[], userId: number | null): string | null =>
  userId === null ? null : (members.find((member) => member.user.id === userId)?.user.name ?? null)
