import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@tc96/ui/button'
import { Input } from '@tc96/ui/input'
import type { WorkspaceResponse } from '@tc96/workspaces/contract'
import { type CreateWorkspaceInput, createWorkspaceInput, suggestSlug } from '@tc96/workspaces/contract/query'
import { useRef } from 'react'
import { useForm } from 'react-hook-form'
import { problemCode, problemMessage, toProblem } from '../../core'
import { useCreateWorkspace } from '../api/use-create-workspace'
import { validationMessage, workspaceMessages } from '../config/messages'
import { FieldRow } from './field-row'

type OnboardingFormProps = {
  /** Replaceable in a test; the default is the server function. */
  create?: Parameters<typeof useCreateWorkspace>[0]
  /** Called with the created workspace; the page goes to its home. */
  onCreated: (workspace: WorkspaceResponse) => void
}

/**
 * The create-workspace form. React Hook Form owns the capture and the submitting state (`isSubmitting`); the mutation
 * is awaited inside the submit, so it has no second waiting state. The contract's `createWorkspaceInput` validates,
 * the slug follows the name until the user types in the slug (AC-07), and the api's 409 or 422 on `slug` shows on the
 * slug field (AC-09).
 */
export function OnboardingForm({ create, onCreated }: OnboardingFormProps) {
  const mutation = useCreateWorkspace(create)
  // Whether the user has typed in the slug: the suggestion stops. Read in event handlers only, never in render.
  const slugEdited = useRef(false)
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting, isSubmitted },
  } = useForm<CreateWorkspaceInput>({
    resolver: zodResolver(createWorkspaceInput),
    defaultValues: { name: '', slug: '' },
  })

  const name = register('name', {
    onChange: (event) => {
      if (slugEdited.current) return
      setValue('slug', suggestSlug(event.target.value) ?? '', { shouldValidate: isSubmitted })
    },
  })
  const slug = register('slug', {
    onChange: () => {
      slugEdited.current = true
    },
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      onCreated(await mutation.mutateAsync(values))
    } catch (error) {
      const problem = toProblem(error)
      const message = problemMessage(problem, workspaceMessages)
      if (problemCode(problem) === 'slug-taken' || problem.errors?.[0]?.path[0] === 'slug') {
        setError('slug', { type: 'server', message })
      } else {
        setError('root.server', { message })
      }
    }
  })

  const fieldMessage = (field: 'name' | 'slug') => {
    const error = errors[field]
    if (!error) return undefined
    return error.type === 'server' ? error.message : validationMessage(field, error.type)
  }

  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={onSubmit}>
      <FieldRow error={fieldMessage('name')} label="Nome do workspace">
        <Input aria-invalid={Boolean(errors.name)} autoComplete="organization" type="text" {...name} />
      </FieldRow>
      <FieldRow
        description="Letras minúsculas, números e hífens. Não pode ser alterado depois."
        error={fieldMessage('slug')}
        label="Endereço"
      >
        <Input aria-invalid={Boolean(errors.slug)} autoComplete="off" type="text" {...slug} />
      </FieldRow>
      {errors.root?.server ? (
        <p className="text-destructive-foreground text-sm" role="alert">
          {errors.root.server.message}
        </p>
      ) : null}
      <Button loading={isSubmitting} type="submit">
        Criar workspace
      </Button>
    </form>
  )
}
