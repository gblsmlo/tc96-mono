import { useMutation } from '@tanstack/react-query'
import { roleSchema } from '@tc96/auth-schemas/access'
import { Button } from '@tc96/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@tc96/ui/table'
import { useState } from 'react'
import { organizationMutations } from '../lib/organization-mutations'
import type { Invitation } from '@tc96/auth-schemas/organization'
import { organizationVocabulary } from '../vocabulary'

const words = organizationVocabulary.invitations

const roleLabel = (role: string) => {
  const known = roleSchema.safeParse(role)
  return known.success ? organizationVocabulary.roles[known.data] : role
}

type InvitationsListProps = { invitations: readonly Invitation[]; canCancel: boolean }

/**
 * The pending invitations of the active organization: the email, the role and when it expires, with a button to
 * cancel each one for a role that may (`invitation:cancel`). A cancel that fails says so beside the table.
 */
export function InvitationsList({ invitations, canCancel }: InvitationsListProps) {
  const cancel = useMutation(organizationMutations.cancelInvitation)
  const [message, setMessage] = useState<{ status: 'status' | 'alert'; text: string }>()

  if (invitations.length === 0) return <p data-testid="invitations-empty">{words.empty}</p>

  const cancelOne = async (invitationId: string) => {
    setMessage(undefined)
    try {
      const result = await cancel.mutateAsync(invitationId)
      setMessage(
        result.ok ? { status: 'status', text: words.cancelled } : { status: 'alert', text: words.cancelFailed },
      )
    } catch {
      setMessage({ status: 'alert', text: words.cancelFailed })
    }
  }

  return (
    <section className="space-y-2">
      {message ? <p role={message.status}>{message.text}</p> : null}
      <Table aria-label={words.title}>
        <TableHeader>
          <TableRow>
            <TableHead>{words.columns.email}</TableHead>
            <TableHead>{words.columns.role}</TableHead>
            <TableHead>{words.columns.expiresAt}</TableHead>
            {canCancel ? <TableHead /> : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {invitations.map((invitation) => (
            <TableRow key={invitation.id}>
              <TableCell>{invitation.email}</TableCell>
              <TableCell>{roleLabel(invitation.role)}</TableCell>
              <TableCell>{words.expiresAt(invitation.expiresAt)}</TableCell>
              {canCancel ? (
                <TableCell>
                  <Button
                    aria-label={words.cancelOf(invitation.email)}
                    disabled={cancel.isPending}
                    onClick={() => void cancelOne(invitation.id)}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    {words.cancel}
                  </Button>
                </TableCell>
              ) : null}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  )
}
