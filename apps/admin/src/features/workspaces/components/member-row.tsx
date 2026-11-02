import { Badge } from '@tc96/ui/badge'
import { Button } from '@tc96/ui/button'
import type { MemberResponse } from '@tc96/workspaces/contract'
import { canManageMember, type MemberRole, workspaceRoles } from '@tc96/workspaces/contract/query'
import { useState } from 'react'
import { problemMessage, toProblem } from '../../core'
import {
  type ChangeMemberRole,
  type MemberAction,
  useArchiveMember,
  useChangeMemberRole,
  useUnarchiveMember,
} from '../api/members-mutations'
import { roleLabels, settingsMessages } from '../config/messages'
import { MemberArchiveDialog } from './member-archive-dialog'

/** The writes a row makes; a test replaces them, the default is the server functions. */
export type MemberActions = { changeRole?: ChangeMemberRole; archive?: MemberAction; unarchive?: MemberAction }

/**
 * One member of the workspace. What the row offers follows `canManageMember` (ADR-0006): the actor sees a role select
 * and an archive or restore action only for a member they may act on, and the select lists only the roles they may
 * grant, so an admin never sees `owner` (AC-22, AC-55, AC-56). The api stays the authority: a 403 hands over to
 * `onDenied`, and a refusal such as `last-owner` is a line under the row while the row keeps what it had (AC-20).
 * There is no delete: a member is archived and restored, never removed (AC-19).
 */
export function MemberRow({
  actor,
  member,
  actions,
  onDenied,
}: {
  actor: MemberRole
  member: MemberResponse
  actions?: MemberActions
  onDenied: () => void
}) {
  const changeRole = useChangeMemberRole(actions?.changeRole)
  const archive = useArchiveMember(actions?.archive)
  const unarchive = useUnarchiveMember(actions?.unarchive)
  const [confirming, setConfirming] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const archived = member.archivedAt !== null
  const manageable = canManageMember(actor, member.role)
  const grantable = workspaceRoles.filter((next) => canManageMember(actor, member.role, next))
  const busy = changeRole.isPending || archive.isPending || unarchive.isPending

  async function run(write: () => Promise<unknown>) {
    setMessage(null)
    try {
      await write()
    } catch (error) {
      const problem = toProblem(error)
      if (problem.status === 403) return onDenied()
      setMessage(problemMessage(problem, settingsMessages))
    }
  }

  return (
    <li className="flex flex-col gap-2 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium text-sm">{member.user.name}</span>
          <span className="truncate text-muted-foreground text-xs">{member.user.email}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {archived ? <Badge variant="secondary">Arquivado</Badge> : null}
          {manageable && !archived ? (
            <select
              aria-label={`Papel de ${member.user.name}`}
              className="h-9 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/24 disabled:opacity-64"
              disabled={busy}
              onChange={(event) => {
                const role = event.target.value as MemberRole
                void run(() => changeRole.mutateAsync({ id: member.id, role }))
              }}
              value={member.role}
            >
              {grantable.map((role) => (
                <option key={role} value={role}>
                  {roleLabels[role]}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-sm">{roleLabels[member.role]}</span>
          )}
          {manageable && archived ? (
            <Button
              disabled={busy}
              onClick={() => void run(() => unarchive.mutateAsync({ id: member.id }))}
              size="sm"
              variant="outline"
            >
              Restaurar
            </Button>
          ) : null}
          {manageable && !archived ? (
            <Button disabled={busy} onClick={() => setConfirming(true)} size="sm" variant="outline">
              Arquivar
            </Button>
          ) : null}
        </div>
      </div>
      {message ? (
        <p className="text-destructive-foreground text-sm" role="alert">
          {message}
        </p>
      ) : null}
      <MemberArchiveDialog
        name={member.user.name}
        onConfirm={() => run(() => archive.mutateAsync({ id: member.id }))}
        onOpenChange={setConfirming}
        open={confirming}
      />
    </li>
  )
}
