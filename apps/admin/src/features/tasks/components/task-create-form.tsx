import { useForm } from '@tanstack/react-form'
import { useMutation } from '@tanstack/react-query'
import { createTaskBody } from '@tc96/tasks/contract'
import { Button } from '@tc96/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@tc96/ui/field'
import { Input } from '@tc96/ui/input'
import { useState } from 'react'
import { useWorkspace } from '../../../layouts/workspace-layout'
import { isForbidden } from '../../core'
import { tasksMutations } from '../lib/tasks-mutations'
import { tasksVocabulary } from '../vocabulary'

/** The first message of a field: a Standard Schema issue (`{ message }`) or a string. */
const firstMessage = (errors: readonly unknown[]) => {
  const [error] = errors
  if (typeof error === 'string') return error
  if (typeof error === 'object' && error !== null && 'message' in error) return String(error.message)
  return undefined
}

/**
 * Creates a task in the active organization. The contract's `createTaskBody` validates on submit, the same rule the
 * api applies; the field repeats the title rule on change for earlier feedback. A created task posts a notice to the
 * workspace layout and invalidates the tasks queries, so the list shows it.
 */
export function TaskCreateForm() {
  const notify = useWorkspace((state) => state.notify)
  const [failure, setFailure] = useState<string>()
  const create = useMutation(tasksMutations.create)

  const form = useForm({
    defaultValues: { title: '' },
    validators: { onSubmit: createTaskBody },
    onSubmit: async ({ value, formApi }) => {
      setFailure(undefined)
      try {
        const result = await create.mutateAsync(value)
        if (isForbidden(result)) return setFailure(tasksVocabulary.forbidden)
        formApi.reset()
        notify(tasksVocabulary.create.done)
      } catch {
        setFailure(tasksVocabulary.create.failed)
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
      {failure ? <p role="alert">{failure}</p> : null}
      <form.Field name="title" validators={{ onChange: createTaskBody.shape.title }}>
        {(field) => {
          const error = firstMessage(field.state.meta.errors)
          return (
            <Field invalid={Boolean(error)}>
              <FieldLabel>{tasksVocabulary.create.label}</FieldLabel>
              <Input
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.target.value)}
                value={field.state.value}
              />
              {error ? (
                <FieldError match>{error}</FieldError>
              ) : (
                <FieldDescription>{tasksVocabulary.create.hint}</FieldDescription>
              )}
            </Field>
          )
        }}
      </form.Field>
      <form.Subscribe selector={(state) => state.isSubmitting}>
        {(isSubmitting) => (
          <Button disabled={isSubmitting} type="submit">
            {tasksVocabulary.create.submit}
          </Button>
        )}
      </form.Subscribe>
    </form>
  )
}
