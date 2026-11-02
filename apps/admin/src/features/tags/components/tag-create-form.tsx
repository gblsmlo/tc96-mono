import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@tc96/ui/button'
import { Input } from '@tc96/ui/input'
import { useForm } from 'react-hook-form'
import { problemMessage, toProblem } from '../../core'
import { type CreateTag, useCreateTag } from '../api/tags-mutations'
import { tagMessages } from '../config/messages'
import { type CreateTagValues, createTagForm } from '../forms/tag-forms'
import { TagColorSelect } from './tag-color-select'

/**
 * The form that adds a tag to the catalog. React Hook Form owns the capture and the submitting state; the contract's
 * `createTagInput` validates, so the name rule is the contract's (ADR-0006). A 409 shows "Essa tag já existe" and adds
 * no row (AC-40); a 403 hands over to `onDenied`.
 */
export function TagCreateForm({ create, onDenied }: { create?: CreateTag; onDenied: () => void }) {
  const mutation = useCreateTag(create)
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CreateTagValues>({ resolver: zodResolver(createTagForm), defaultValues: { name: '', color: 'gray' } })

  const submit = handleSubmit(async (values) => {
    try {
      await mutation.mutateAsync(values)
      reset({ name: '', color: values.color })
    } catch (error) {
      const problem = toProblem(error)
      if (problem.status === 403) return onDenied()
      setError('root.server', { message: problemMessage(problem, tagMessages) })
    }
  })

  const message = errors.name ? tagMessages.fields.name : errors.root?.server?.message

  return (
    <form className="flex flex-col gap-2 p-4" noValidate onSubmit={submit}>
      <div className="flex flex-wrap items-center gap-3">
        <Input
          aria-invalid={Boolean(message)}
          aria-label="Nome da nova tag"
          className="max-w-64"
          placeholder="Nome da tag"
          type="text"
          {...register('name')}
        />
        <TagColorSelect aria-label="Cor da nova tag" {...register('color')} />
        <Button loading={isSubmitting} type="submit">
          Criar tag
        </Button>
      </div>
      {message ? (
        <p className="text-destructive-foreground text-sm" role="alert">
          {message}
        </p>
      ) : null}
    </form>
  )
}
