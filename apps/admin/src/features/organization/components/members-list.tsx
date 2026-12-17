import { useMutation } from '@tanstack/react-query'
import { type Role, ROLES, roleSchema } from '@tc96/auth-schemas/access'
import { Button } from '@tc96/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@tc96/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@tc96/ui/table'
import { useState } from 'react'
import type { Member } from '../lib/organization-members'
import { organizationMutations } from '../lib/organization-mutations'
import type { OrganizationWrite } from '../lib/organization-write'
import { organizationVocabulary } from '../vocabulary'

const words = organizationVocabulary.members
const roleItems = ROLES.map((role) => ({ value: role, label: organizationVocabulary.roles[role] }))

const roleLabel = (role: string) => {
  const known = roleSchema.safeParse(role)
  return known.success ? organizationVocabulary.roles[known.data] : role
}

type MembersListProps = {
  members: readonly Member[]
  selfId: string | null
  canUpdate: boolean
  canRemove: boolean
}

/**
 * The members of the active organization, with their role. A role with `member:update` changes another person's role
 * in place, and one with `member:delete` removes another person; nobody acts on their own row. Better Auth still
 * decides: an admin who changes or removes an owner is refused there, and the list says so.
 */
export function MembersList({ members, selfId, canUpdate, canRemove }: MembersListProps) {
  const updateRole = useMutation(organizationMutations.updateMemberRole)
  const remove = useMutation(organizationMutations.removeMember)
  const [message, setMessage] = useState<{ status: 'status' | 'alert'; text: string }>()
  const pending = updateRole.isPending || remove.isPending

  const run = async (write: () => Promise<OrganizationWrite>, done: string) => {
    setMessage(undefined)
    try {
      const result = await write()
      if (result.ok) setMessage({ status: 'status', text: done })
      else setMessage({ status: 'alert', text: result.forbidden ? words.refused : words.writeFailed })
    } catch {
      setMessage({ status: 'alert', text: words.writeFailed })
    }
  }

  return (
    <section className="space-y-2">
      {message ? <p role={message.status}>{message.text}</p> : null}
      <Table aria-label={words.title}>
        <TableHeader>
          <TableRow>
            <TableHead>{words.columns.name}</TableHead>
            <TableHead>{words.columns.email}</TableHead>
            <TableHead>{words.columns.role}</TableHead>
            {canRemove ? <TableHead /> : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {members.map((member) => {
            const self = member.id === selfId
            return (
              <TableRow data-testid="member-row" key={member.id}>
                <TableCell>{self ? `${member.name} (${words.you})` : member.name}</TableCell>
                <TableCell>{member.email}</TableCell>
                <TableCell>
                  {canUpdate && !self ? (
                    <Select
                      disabled={pending}
                      items={roleItems}
                      onValueChange={(value) => {
                        if (value && value !== member.role)
                          void run(
                            () => updateRole.mutateAsync({ memberId: member.id, role: value as Role }),
                            words.roleChanged(member.name),
                          )
                      }}
                      value={member.role}
                    >
                      <SelectTrigger aria-label={words.roleOf(member.name)}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ROLES.map((role) => (
                          <SelectItem key={role} value={role}>
                            {organizationVocabulary.roles[role]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    roleLabel(member.role)
                  )}
                </TableCell>
                {canRemove ? (
                  <TableCell>
                    {self ? null : (
                      <Button
                        aria-label={words.removeOf(member.name)}
                        disabled={pending}
                        onClick={() => void run(() => remove.mutateAsync(member.id), words.removed(member.name))}
                        size="sm"
                        type="button"
                        variant="outline"
                      >
                        {words.remove}
                      </Button>
                    )}
                  </TableCell>
                ) : null}
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </section>
  )
}
