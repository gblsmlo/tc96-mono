import { zodResolver } from '@hookform/resolvers/zod'
import { RichTextEditor, type RichTextValue } from '@tc96/patterns'
import { Button } from '@tc96/ui/button'
import { Field, FieldError, FieldLabel } from '@tc96/ui/field'
import { Input } from '@tc96/ui/input'
import { type CreateNoteInput, createNoteInput } from '@tc96/notes/contract/query'
import { useForm } from 'react-hook-form'
import { problemMessage, toProblem } from '../../core'
import { noteMessages } from '../config/messages'

type NoteFormProps = {
  defaultValues: CreateNoteInput
  /** Saves the note. A failure is thrown as the api's problem, and the form shows it. */
  onSubmit: (input: CreateNoteInput) => Promise<unknown>
  /** The api answered 403: the caller is not the note's author. The page shows the permission surface. */
  onDenied?: () => void
  submitLabel: string
}

/**
 * The note form, for a new note and for a change: a title and the rich-text editor. React Hook Form owns the
 * capture and the submitting state; the contract's `createNoteInput` validates, so the title rule is the contract's
 * (ADR-0006). The editor is uncontrolled: it starts from `defaultValues.body` and hands every change to the form, so
 * a saved note opens again with the structure it was saved with (AC-31).
 */
export function NoteForm({ defaultValues, onSubmit, onDenied, submitLabel }: NoteFormProps) {
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting, isSubmitSuccessful },
  } = useForm<CreateNoteInput>({ resolver: zodResolver(createNoteInput), defaultValues })

  const submit = handleSubmit(async (input) => {
    try {
      await onSubmit(input)
    } catch (error) {
      const problem = toProblem(error)
      if (problem.status === 403) return onDenied?.()
      const message = problemMessage(problem, noteMessages)
      if (problem.errors?.[0]?.path[0] === 'title') setError('title', { type: 'server', message })
      else setError('root.server', { message })
    }
  })

  const titleError = errors.title
    ? errors.title.type === 'server'
      ? errors.title.message
      : noteMessages.fields.title
    : undefined

  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={submit}>
      <Field invalid={Boolean(titleError)}>
        <FieldLabel>Título</FieldLabel>
        <Input aria-invalid={Boolean(errors.title)} type="text" {...register('title')} />
        <FieldError match={Boolean(titleError)} role="alert">
          {titleError}
        </FieldError>
      </Field>
      <div className="rounded-lg border p-3">
        <RichTextEditor
          aria-label="Conteúdo da nota"
          defaultValue={defaultValues.body as RichTextValue}
          onValueChange={(value) => setValue('body', value as CreateNoteInput['body'], { shouldDirty: true })}
          placeholder="Escreva a nota. Digite / para ver os blocos."
        />
      </div>
      {errors.root?.server ? (
        <p className="text-destructive-foreground text-sm" role="alert">
          {errors.root.server.message}
        </p>
      ) : null}
      {isSubmitSuccessful && !errors.root?.server ? <p role="status">Nota salva.</p> : null}
      <div className="flex justify-end">
        <Button loading={isSubmitting} type="submit">
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
