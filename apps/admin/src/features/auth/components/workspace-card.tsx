import { useMutation } from '@tanstack/react-query'
import { Button } from '@tc96/ui/button'
import { Input } from '@tc96/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@tc96/ui/select'
import { useState } from 'react'
import { usePage } from '../../../layouts/page-layout'
import { workspaceNameSchema } from '../functions/workspaces.functions'
import { workspacesMutations } from '../lib/workspaces-mutations'
import type { OrganizationPerson, Workspace, WorkspaceWrite } from '../lib/workspaces-view'
import { workspacesVocabulary } from '../vocabulary'

const words = workspacesVocabulary.workspace

/** What the role of the person looking may do on a workspace, read from `ROLE_GRANTS` by the page. */
export type WorkspaceGrants = { rename: boolean; delete: boolean; addMember: boolean; removeMember: boolean }

type WorkspaceCardProps = {
  workspace: Workspace
  people: readonly OrganizationPerson[]
  selfId: string
  can: WorkspaceGrants
}

const refusalText = (result: Extract<WorkspaceWrite, { ok: false }>) =>
  result.forbidden
    ? workspacesVocabulary.refused
    : ((result.code && workspacesVocabulary.refusal[result.code]) ?? workspacesVocabulary.writeFailed)

/**
 * One workspace: its name and its members, and, for a role that may, renaming it, deleting it, putting a person of
 * the organization in it and taking one out. A success posts a notice to the page; a refusal says why beside the
 * workspace. The api still decides each act, whatever this card offers.
 */
export function WorkspaceCard({ workspace, people, selfId, can }: WorkspaceCardProps) {
  const rename = useMutation(workspacesMutations.rename)
  const remove = useMutation(workspacesMutations.delete)
  const addMember = useMutation(workspacesMutations.addMember)
  const removeMember = useMutation(workspacesMutations.removeMember)
  const notify = usePage((state) => state.notify)
  const [name, setName] = useState(workspace.name)
  const [picked, setPicked] = useState<string | null>(null)
  const [error, setError] = useState<string>()
  const pending = rename.isPending || remove.isPending || addMember.isPending || removeMember.isPending

  const run = async (write: () => Promise<WorkspaceWrite>, done: string) => {
    setError(undefined)
    try {
      const result = await write()
      if (result.ok) notify(done)
      else setError(refusalText(result))
    } catch {
      setError(workspacesVocabulary.writeFailed)
    }
  }

  const members = workspace.members
  const outside = people.filter((person) => !members?.some((member) => member.userId === person.userId))
  const pickable = outside.map((person) => ({ value: person.userId, label: `${person.name} (${person.email})` }))

  return (
    <section aria-label={words.listOf(workspace.name)} className="space-y-3 rounded-lg border p-4">
      <h2 className="font-semibold">{workspace.name}</h2>
      {error ? <p role="alert">{error}</p> : null}
      {can.rename || can.delete ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {can.rename ? (
            <form
              className="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault()
                const parsed = workspaceNameSchema.safeParse(name)
                if (!parsed.success) return setError(workspacesVocabulary.create.invalid)
                void run(
                  () => rename.mutateAsync({ teamId: workspace.id, name: parsed.data }),
                  words.renamed(parsed.data),
                )
              }}
            >
              <Input
                aria-label={words.renameOf(workspace.name)}
                onChange={(event) => setName(event.target.value)}
                value={name}
              />
              <Button disabled={pending} type="submit" variant="outline">
                {words.rename}
              </Button>
            </form>
          ) : null}
          {can.delete ? (
            <Button
              aria-label={words.deleteOf(workspace.name)}
              disabled={pending}
              onClick={() => void run(() => remove.mutateAsync(workspace.id), words.deleted(workspace.name))}
              type="button"
              variant="outline"
            >
              {words.delete}
            </Button>
          ) : null}
        </div>
      ) : null}
      {members === null ? (
        <p>{words.notInside}</p>
      ) : members.length === 0 ? (
        <p>{words.noMembers}</p>
      ) : (
        <ul className="space-y-1">
          {members.map((member) => (
            <li className="flex items-center justify-between gap-2" data-testid="workspace-member" key={member.userId}>
              <span>
                {member.userId === selfId ? `${member.name} (${words.you})` : member.name} · {member.email}
              </span>
              {can.removeMember ? (
                <Button
                  aria-label={words.removeOf(member.name, workspace.name)}
                  disabled={pending}
                  onClick={() =>
                    void run(
                      () => removeMember.mutateAsync({ teamId: workspace.id, userId: member.userId }),
                      words.removed(member.name, workspace.name),
                    )
                  }
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  {words.remove}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {can.addMember && pickable.length > 0 ? (
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            const person = outside.find(({ userId }) => userId === picked)
            if (!person) return
            void run(
              () => addMember.mutateAsync({ teamId: workspace.id, userId: person.userId }),
              words.added(person.name, workspace.name),
            ).then(() => setPicked(null))
          }}
        >
          <Select items={pickable} onValueChange={(value) => setPicked(value)} value={picked}>
            <SelectTrigger aria-label={words.addWho(workspace.name)}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {pickable.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button disabled={pending || picked === null} type="submit">
            {words.add}
          </Button>
        </form>
      ) : null}
    </section>
  )
}
