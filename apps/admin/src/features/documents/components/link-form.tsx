import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@tc96/ui/button'
import { Field, FieldError, FieldLabel } from '@tc96/ui/field'
import { Input } from '@tc96/ui/input'
import type { ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { problemMessage, toProblem } from '../../core'
import { useAttachLink } from '../api/use-document-mutations'
import { documentMessages, linkValidationMessage } from '../config/messages'
import { type LinkFormInput, type LinkFormValues, linkFormSchema } from '../forms/link-form'
import type { DocumentTarget } from '../lib/target'

function Row({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <Field invalid={Boolean(error)}>
      <FieldLabel>{label}</FieldLabel>
      {children}
      <FieldError match={Boolean(error)} role="alert">
        {error}
      </FieldError>
    </Field>
  )
}

/**
 * Attaches a link to the target. Two fields with their own validation and errors, so React Hook Form owns the capture
 * and `isSubmitting` is the one waiting state: the mutation is awaited inside the submit. The contract's rules
 * validate (`linkFormSchema`); a refusal from the api is a form-level pt-BR message, never the api's English title.
 * A link needs no storage, so this works while files are off (AC-35).
 */
export function LinkForm({ target }: { target: DocumentTarget }) {
  const attach = useAttachLink(target)
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LinkFormValues, unknown, LinkFormInput>({
    resolver: zodResolver(linkFormSchema),
    defaultValues: { name: '', url: '' },
  })

  const submit = handleSubmit(async (input) => {
    try {
      await attach.mutateAsync(input)
      reset()
    } catch (error) {
      setError('root.server', { message: problemMessage(toProblem(error), documentMessages) })
    }
  })

  return (
    <form
      aria-label="Anexar link"
      className="flex flex-col gap-3 sm:flex-row sm:items-start"
      noValidate
      onSubmit={submit}
    >
      <Row error={errors.name ? linkValidationMessage('name') : undefined} label="Nome do link">
        <Input aria-invalid={Boolean(errors.name)} autoComplete="off" type="text" {...register('name')} />
      </Row>
      <Row error={errors.url ? linkValidationMessage('url') : undefined} label="Endereço do link">
        <Input aria-invalid={Boolean(errors.url)} autoComplete="off" type="text" {...register('url')} />
      </Row>
      <Button className="sm:mt-6" disabled={isSubmitting} type="submit" variant="outline">
        Anexar link
      </Button>
      {errors.root?.server ? (
        <p className="text-destructive-foreground text-sm" role="alert">
          {errors.root.server.message}
        </p>
      ) : null}
    </form>
  )
}
