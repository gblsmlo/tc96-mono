import { useForm } from '@tanstack/react-form'
import { useRouter } from '@tanstack/react-router'
import { createTaskBody } from '@tc96/tasks/contract'
import { Button } from '@tc96/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@tc96/ui/field'
import { Input } from '@tc96/ui/input'
import { useState } from 'react'
import { isForbidden } from '../../users'
import { createTaskFn } from '../api/create-task'

/** The first message of a field: a Standard Schema issue (`{ message }`) or a string. */
const firstMessage = (errors: readonly unknown[]) => {
  const [error] = errors
  if (typeof error === 'string') return error
  if (typeof error === 'object' && error !== null && 'message' in error) return String(error.message)
  return undefined
}

/**
 * Creates a task in the active organization. The package's `createTaskBody` validates on submit, the authority the
 * api applies too; the field repeats the title rule on change for earlier feedback. A created task reloads the route's
 * list (`router.invalidate()`).
 */
export function TaskCreateForm() {
  const router = useRouter()
  const [failure, setFailure] = useState<string>()

  const form = useForm({
    defaultValues: { title: '' },
    validators: { onSubmit: createTaskBody },
    onSubmit: async ({ value, formApi }) => {
      setFailure(undefined)
      try {
        const result = await createTaskFn({ data: value })
        if (isForbidden(result)) return setFailure('Você não tem permissão para criar tasks nesta organização.')
        formApi.reset()
        await router.invalidate()
      } catch {
        setFailure('Não foi possível criar a task. Tente de novo.')
      }
    },
  })

  return (
    <form
      data-testid="task-create-form"
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        void form.handleSubmit()
      }}
    >
      {failure && <p role="alert">{failure}</p>}
      <form.Field name="title" validators={{ onChange: createTaskBody.shape.title }}>
        {(field) => {
          const error = firstMessage(field.state.meta.errors)
          return (
            <Field invalid={Boolean(error)}>
              <FieldLabel>Nova task</FieldLabel>
              <Input
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
                onBlur={field.handleBlur}
              />
              {error ? (
                <FieldError match>{error}</FieldError>
              ) : (
                <FieldDescription>Um título de 1 a 200 caracteres.</FieldDescription>
              )}
            </Field>
          )
        }}
      </form.Field>
      <form.Subscribe selector={(state) => state.isSubmitting}>
        {(isSubmitting) => (
          <Button type="submit" disabled={isSubmitting}>
            Criar task
          </Button>
        )}
      </form.Subscribe>
    </form>
  )
}
