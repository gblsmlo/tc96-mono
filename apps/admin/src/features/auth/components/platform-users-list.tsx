import { useMutation } from '@tanstack/react-query'
import { platformRoleSchema } from '@tc96/auth-schemas/access'
import { Button } from '@tc96/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@tc96/ui/table'
import { useState } from 'react'
import { usePage } from '../../../layouts/page-layout'
import { platformMutations } from '../lib/platform-mutations'
import type { PlatformUser, PlatformWrite } from '../lib/platform-users'
import { platformVocabulary as words } from '../vocabulary'

const roleLabel = (role: string) => {
  const known = platformRoleSchema.safeParse(role)
  return known.success ? words.roles[known.data] : role
}

/**
 * Every user of the platform, with the platform role and whether the user is banned, and a button to ban or unban
 * anyone but the platform admin looking. Better Auth still decides: a role without `user:ban` is refused there.
 */
export function PlatformUsersList({ users, selfId }: { users: readonly PlatformUser[]; selfId: string | null }) {
  const ban = useMutation(platformMutations.ban)
  const unban = useMutation(platformMutations.unban)
  const notify = usePage((state) => state.notify)
  const [error, setError] = useState<string>()
  const pending = ban.isPending || unban.isPending

  const run = async (write: () => Promise<PlatformWrite>, done: string) => {
    setError(undefined)
    try {
      const result = await write()
      if (result.ok) notify(done)
      else setError(result.forbidden ? words.refused : words.writeFailed)
    } catch {
      setError(words.writeFailed)
    }
  }

  return (
    <section className="space-y-2">
      {error ? <p role="alert">{error}</p> : null}
      <Table aria-label={words.title}>
        <TableHeader>
          <TableRow>
            <TableHead>{words.columns.name}</TableHead>
            <TableHead>{words.columns.email}</TableHead>
            <TableHead>{words.columns.role}</TableHead>
            <TableHead>{words.columns.status}</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => {
            const self = user.id === selfId
            return (
              <TableRow data-testid="platform-user-row" key={user.id}>
                <TableCell>{self ? `${user.name} (${words.you})` : user.name}</TableCell>
                <TableCell>{user.email}</TableCell>
                <TableCell>{roleLabel(user.role)}</TableCell>
                <TableCell>{user.banned ? words.banned : words.active}</TableCell>
                <TableCell>
                  {self ? null : user.banned ? (
                    <Button
                      aria-label={words.unbanOf(user.name)}
                      disabled={pending}
                      onClick={() => void run(() => unban.mutateAsync(user.id), words.unbannedDone(user.name))}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      {words.unban}
                    </Button>
                  ) : (
                    <Button
                      aria-label={words.banOf(user.name)}
                      disabled={pending}
                      onClick={() => void run(() => ban.mutateAsync(user.id), words.bannedDone(user.name))}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      {words.ban}
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </section>
  )
}
