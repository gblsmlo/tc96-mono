import { useMutation } from '@tanstack/react-query'
import { Button } from '@tc96/ui/button'
import { Field, FieldError, FieldLabel } from '@tc96/ui/field'
import { Input } from '@tc96/ui/input'
import { useState } from 'react'
import { workspaceNameSchema } from '../functions/workspaces.functions'
import { usePage } from '../../../layouts/page-layout'
import { workspacesMutations } from '../lib/workspaces-mutations'
import { workspacesVocabulary } from '../vocabulary'

const words = workspacesVocabulary.create

/**
 * Creates a workspace in the active organization, with its creator in it: a notice on success, a message on a
 * refusal or a failure, with the name kept. The api still decides: a role without `team:create` is refused there.
 */
export function WorkspaceCreateForm() {
  const create = useMutation(workspacesMutations.create)
  const notify = usePage((state) => state.notify)
  const [name, setName] = useState('')
  const [error, setError] = useState<string>()

  const submit = async () => {
    const parsed = workspaceNameSchema.safeParse(name)
    if (!parsed.success) return setError(words.invalid)
    setError(undefined)
    try {
      const result = await create.mutateAsync(parsed.data)
      if (!result.ok)
        return setError(result.forbidden ? workspacesVocabulary.refused : workspacesVocabulary.writeFailed)
      notify(words.created(parsed.data))
      setName('')
    } catch {
      setError(workspacesVocabulary.writeFailed)
    }
  }

  return (
    <form
      aria-label={words.title}
      className="flex flex-col gap-4 sm:flex-row sm:items-end"
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <Field invalid={Boolean(error)}>
        <FieldLabel>{words.label}</FieldLabel>
        <Input onChange={(event) => setName(event.target.value)} value={name} />
        {error ? <FieldError match>{error}</FieldError> : null}
      </Field>
      <Button disabled={create.isPending} type="submit">
        {create.isPending ? words.submitting : words.submit}
      </Button>
    </form>
  )
}
