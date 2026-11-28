import { useForm } from '@tanstack/react-form'
import { createTaskBody } from '@tc96/tasks/contract'
import { Button } from '@tc96/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@tc96/ui/field'
import { Input } from '@tc96/ui/input'
import { useState } from 'react'
import { vocabulary } from '../../../config/vocabulary'
import { useWorkspace } from '../../../layouts/workspace-layout'
import { createTask } from '../lib/tasks-requests'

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
 * workspace layout and calls `onCreated`, which reloads the screen.
 */
export function TaskCreateForm({ onCreated }: { onCreated: () => void }) {
  const notify = useWorkspace((state) => state.notify)
  const [failure, setFailure] = useState<string>()

  const form = useForm({
    defaultValues: { title: '' },
    validators: { onSubmit: createTaskBody },
    onSubmit: async ({ value, formApi }) => {
      setFailure(undefined)
      const result = await createTask(value)
      if (!result.ok) return setFailure(vocabulary.tasks.error[result.failure])
      formApi.reset()
      notify(vocabulary.tasks.create.done)
      onCreated()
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
              <FieldLabel>{vocabulary.tasks.create.label}</FieldLabel>
              <Input
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.target.value)}
                value={field.state.value}
              />
              {error ? (
                <FieldError match>{error}</FieldError>
              ) : (
                <FieldDescription>{vocabulary.tasks.create.hint}</FieldDescription>
              )}
            </Field>
          )
        }}
      </form.Field>
      <form.Subscribe selector={(state) => state.isSubmitting}>
        {(isSubmitting) => (
          <Button disabled={isSubmitting} type="submit">
            {vocabulary.tasks.create.submit}
          </Button>
        )}
      </form.Subscribe>
    </form>
  )
}
