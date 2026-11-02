import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@tc96/ui/button'
import { Input } from '@tc96/ui/input'
import type { TagResponse } from '@tc96/tags/contract'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { problemMessage, toProblem } from '../../core'
import { type RemoveTag, type UpdateTag, useRemoveTag, useUpdateTag } from '../api/tags-mutations'
import { tagMessages } from '../config/messages'
import { type TagNameValues, tagNameForm } from '../forms/tag-forms'
import { TagColorSelect } from './tag-color-select'
import { TagRemoveDialog } from './tag-remove-dialog'
import { TagSwatch } from './tag-swatch'

/** The writes a row makes; a test replaces them, the default is the server functions. */
export type TagActions = { update?: UpdateTag; remove?: RemoveTag }

/**
 * One tag of the catalog. An owner or admin renames it on leaving the field (the contract's name rule validates,
 * and a refused or invalid name puts the stored one back), recolors it and removes it after a confirmation; anyone
 * else sees the tag with no action at all (AC-39). A 409 is the duplicate line (AC-40); a 403 hands over to `onDenied`.
 */
export function TagRow({
  tag,
  editable,
  actions,
  onDenied,
}: {
  tag: TagResponse
  editable: boolean
  actions?: TagActions
  onDenied: () => void
}) {
  const update = useUpdateTag(actions?.update)
  const remove = useRemoveTag(actions?.remove)
  const [confirming, setConfirming] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TagNameValues>({ resolver: zodResolver(tagNameForm), defaultValues: { name: tag.name } })

  async function run(write: () => Promise<unknown>) {
    setMessage(null)
    try {
      await write()
    } catch (error) {
      const problem = toProblem(error)
      reset({ name: tag.name })
      if (problem.status === 403) return onDenied()
      setMessage(problemMessage(problem, tagMessages))
    }
  }

  const rename = handleSubmit(async ({ name }) => {
    if (name === tag.name) return reset({ name })
    await run(async () => {
      const saved = await update.mutateAsync({ id: tag.id, changes: { name } })
      reset({ name: saved.name })
    })
  })
  const nameField = register('name', { onBlur: () => void rename() })

  if (!editable) {
    return (
      <li className="flex items-center gap-3 p-4">
        <TagSwatch color={tag.color} />
        <span className="font-medium text-sm">{tag.name}</span>
      </li>
    )
  }

  const busy = update.isPending || remove.isPending
  return (
    <li className="flex flex-col gap-2 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <TagSwatch color={tag.color} />
        <Input
          aria-invalid={Boolean(errors.name)}
          aria-label={`Nome da tag ${tag.name}`}
          className="max-w-64"
          type="text"
          {...nameField}
        />
        <TagColorSelect
          aria-label={`Cor da tag ${tag.name}`}
          disabled={busy}
          onChange={(event) => {
            const color = event.target.value as TagResponse['color']
            void run(() => update.mutateAsync({ id: tag.id, changes: { color } }))
          }}
          value={tag.color}
        />
        <Button disabled={busy} onClick={() => setConfirming(true)} size="sm" variant="outline">
          Remover
          <span className="sr-only"> tag {tag.name}</span>
        </Button>
      </div>
      {errors.name ? (
        <p className="text-destructive-foreground text-sm" role="alert">
          {tagMessages.fields.name}
        </p>
      ) : null}
      {message ? (
        <p className="text-destructive-foreground text-sm" role="alert">
          {message}
        </p>
      ) : null}
      <TagRemoveDialog
        name={tag.name}
        onConfirm={() => run(() => remove.mutateAsync({ id: tag.id }))}
        onOpenChange={setConfirming}
        open={confirming}
      />
    </li>
  )
}
