import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@tc96/ui/button'
import { Input } from '@tc96/ui/input'
import { Textarea } from '@tc96/ui/textarea'
import { useForm } from 'react-hook-form'
import { problemMessage, toProblem } from '../../core'
import { type AgendaField, agendaFields, agendaMessages, validationMessage } from '../config/messages'
import { type AgendaFormInput, type AgendaFormValues, agendaFormSchema } from '../forms/agenda-entry-form'
import { FieldRow } from './field-row'

type AgendaEntryFormProps = {
  defaultValues: AgendaFormValues
  /** Saves the entry. A failure is thrown as the api's problem, and the form shows it. */
  onSubmit: (input: AgendaFormInput) => Promise<unknown>
  /** The api answered 403: the caller is not the organizer. The page shows the permission surface. */
  onDenied?: () => void
  onCancel?: () => void
  submitLabel: string
}

/**
 * The agenda entry form, for a new entry and for a change. React Hook Form owns the capture and the submitting
 * state (`isSubmitting`), and the mutation is awaited inside the submit, so there is no second waiting state. The
 * contract's rules validate (`agendaFormSchema`); a 422 puts its message on the field `errors[].path` names, a 403
 * hands over to `onDenied`, and anything else is a form-level message.
 */
export function AgendaEntryForm({ defaultValues, onSubmit, onDenied, onCancel, submitLabel }: AgendaEntryFormProps) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<AgendaFormValues, unknown, AgendaFormInput>({
    resolver: zodResolver(agendaFormSchema),
    defaultValues,
  })

  const submit = handleSubmit(async (input) => {
    try {
      await onSubmit(input)
    } catch (error) {
      const problem = toProblem(error)
      if (problem.status === 403) return onDenied?.()
      const field = problem.errors?.[0]?.path[0]
      const message = problemMessage(problem, agendaMessages)
      if (field && (agendaFields as string[]).includes(field))
        setError(field as AgendaField, { type: 'server', message })
      else setError('root.server', { message })
    }
  })

  const message = (field: AgendaField) => {
    const error = errors[field]
    if (!error) return undefined
    return error.type === 'server' ? error.message : validationMessage(field, error.type)
  }

  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={submit}>
      <FieldRow error={message('title')} label="Título">
        <Input aria-invalid={Boolean(errors.title)} type="text" {...register('title')} />
      </FieldRow>
      <div className="grid gap-4 sm:grid-cols-2">
        <FieldRow error={message('startsAt')} label="Início">
          <Input aria-invalid={Boolean(errors.startsAt)} type="datetime-local" {...register('startsAt')} />
        </FieldRow>
        <FieldRow error={message('endsAt')} label="Fim">
          <Input aria-invalid={Boolean(errors.endsAt)} type="datetime-local" {...register('endsAt')} />
        </FieldRow>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input className="size-4 accent-primary" type="checkbox" {...register('isAllDay')} />
        Dia inteiro
      </label>
      <FieldRow error={message('location')} label="Local">
        <Input aria-invalid={Boolean(errors.location)} type="text" {...register('location')} />
      </FieldRow>
      <FieldRow error={message('description')} label="Descrição">
        <Textarea aria-invalid={Boolean(errors.description)} {...register('description')} />
      </FieldRow>
      {errors.root?.server ? (
        <p className="text-destructive-foreground text-sm" role="alert">
          {errors.root.server.message}
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        {onCancel ? (
          <Button onClick={onCancel} type="button" variant="outline">
            Descartar
          </Button>
        ) : null}
        <Button loading={isSubmitting} type="submit">
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
