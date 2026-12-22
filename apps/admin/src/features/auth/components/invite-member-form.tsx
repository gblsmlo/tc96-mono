import { useForm } from '@tanstack/react-form'
import { useMutation } from '@tanstack/react-query'
import { DEFAULT_ROLE, type Role, ROLES } from '@tc96/auth-schemas/access'
import { Button } from '@tc96/ui/button'
import { Field, FieldError, FieldLabel } from '@tc96/ui/field'
import { Input } from '@tc96/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@tc96/ui/select'
import { useState } from 'react'
import { z } from 'zod'
import { organizationMutations } from '../lib/organization-mutations'
import { organizationVocabulary } from '../vocabulary'

const words = organizationVocabulary.invite
const emailFormat = z.email()

type Outcome = { status: 'sent' | 'error'; message: string }

/**
 * Invites an email to the active organization with a role, `member` by default. Each outcome shows a message: sent
 * (and the form is cleared), refused by the role, refused by Better Auth (already invited, already a member), or
 * failed. The api still decides: a role without `invitation:create` is refused there whatever this form shows.
 */
export function InviteMemberForm() {
  const invite = useMutation(organizationMutations.invite)
  const [outcome, setOutcome] = useState<Outcome>()

  const form = useForm({
    defaultValues: { email: '', role: DEFAULT_ROLE as Role },
    onSubmit: async ({ value, formApi }) => {
      setOutcome(undefined)
      try {
        const result = await invite.mutateAsync(value)
        if (result.ok) {
          setOutcome({ status: 'sent', message: words.sent(value.email) })
          formApi.reset()
          return
        }
        const message = result.forbidden
          ? words.forbidden
          : ((result.code && words.refusal[result.code]) ?? words.failed)
        setOutcome({ status: 'error', message })
      } catch {
        setOutcome({ status: 'error', message: words.failed })
      }
    },
  })

  return (
    <form
      aria-label={words.title}
      className="flex flex-col gap-4 sm:flex-row sm:items-end"
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        void form.handleSubmit()
      }}
    >
      <form.Field
        name="email"
        validators={{
          onSubmit: ({ value }) => (emailFormat.safeParse(value.trim()).success ? undefined : words.email.invalid),
        }}
      >
        {(field) => {
          const invalid = field.state.meta.errors[0]
          return (
            <Field className="flex-1" invalid={Boolean(invalid)}>
              <FieldLabel>{words.email.label}</FieldLabel>
              <Input
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.target.value)}
                type="email"
                value={field.state.value}
              />
              {invalid ? <FieldError match>{String(invalid)}</FieldError> : null}
            </Field>
          )
        }}
      </form.Field>
      <form.Field name="role">
        {(field) => (
          <Field>
            <FieldLabel>{words.role.label}</FieldLabel>
            <Select
              items={ROLES.map((role) => ({ value: role, label: organizationVocabulary.roles[role] }))}
              onValueChange={(value) => {
                if (value) field.handleChange(value as Role)
              }}
              value={field.state.value}
            >
              <SelectTrigger aria-label={words.role.label}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROLES.map((role) => (
                  <SelectItem key={role} value={role}>
                    {organizationVocabulary.roles[role]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        )}
      </form.Field>
      <form.Subscribe selector={(state) => state.isSubmitting}>
        {(submitting) => (
          <Button disabled={submitting} type="submit">
            {submitting ? words.submitting : words.submit}
          </Button>
        )}
      </form.Subscribe>
      {outcome ? <p role={outcome.status === 'sent' ? 'status' : 'alert'}>{outcome.message}</p> : null}
    </form>
  )
}
