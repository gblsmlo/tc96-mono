import { useForm } from '@tanstack/react-form'
import { useMutation } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { Button } from '@tc96/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@tc96/ui/field'
import { Input } from '@tc96/ui/input'
import { useState } from 'react'
import { organizationNameSchema } from '../functions/organization.functions'
import { organizationMutations } from '../lib/organization-mutations'
import { organizationVocabulary } from '../vocabulary'

const words = organizationVocabulary.onboarding

/**
 * Asks for the name of a new organization and creates it: the person becomes its owner and the organization the
 * active one, then the admin's home opens on it. A refusal or a failure shows a message and keeps the name typed.
 */
export function OrganizationCreateForm() {
  const navigate = useNavigate()
  const create = useMutation(organizationMutations.create)
  const [error, setError] = useState<string>()

  const form = useForm({
    defaultValues: { name: '' },
    onSubmit: async ({ value }) => {
      setError(undefined)
      try {
        const result = await create.mutateAsync(value.name)
        if ('refused' in result) return setError(words.refused)
        await navigate({ to: '/' })
      } catch {
        setError(words.failed)
      }
    },
  })

  return (
    <form
      className="flex max-w-md flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        void form.handleSubmit()
      }}
    >
      {error ? <p role="alert">{error}</p> : null}
      <form.Field
        name="name"
        validators={{
          onSubmit: ({ value }) => (organizationNameSchema.safeParse(value).success ? undefined : words.name.invalid),
        }}
      >
        {(field) => {
          const invalid = field.state.meta.errors[0]
          return (
            <Field invalid={Boolean(invalid)}>
              <FieldLabel>{words.name.label}</FieldLabel>
              <Input
                autoFocus
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.target.value)}
                value={field.state.value}
              />
              {invalid ? (
                <FieldError match>{String(invalid)}</FieldError>
              ) : (
                <FieldDescription>{words.name.hint}</FieldDescription>
              )}
            </Field>
          )
        }}
      </form.Field>
      <form.Subscribe selector={(state) => state.isSubmitting}>
        {(submitting) => (
          <Button disabled={submitting} type="submit">
            {submitting ? words.submitting : words.submit}
          </Button>
        )}
      </form.Subscribe>
    </form>
  )
}
