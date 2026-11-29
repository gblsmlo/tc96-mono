import { useForm } from '@tanstack/react-form'
import type { AnyFormApi } from '@tanstack/react-form'
import { useSelector } from '@tanstack/react-store'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { z } from 'zod'
import type { User } from '@tc96/users/contract'
import { Button } from '@tc96/ui/button'
import { Checkbox } from '@tc96/ui/checkbox'
import { Field, FieldDescription, FieldError, FieldLabel } from '@tc96/ui/field'
import { Input } from '@tc96/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@tc96/ui/select'
import { FIRST_PAGE } from '../../../config/constants'
import { vocabulary } from '../../../config/vocabulary'
import { isForbidden } from '../api/forbidden'
import { updateUserFn } from '../api/update-user'

type UserFormValues = {
  name: string
  preferences: {
    theme: 'light' | 'dark' | 'system'
    notifications: { email: boolean; sms: boolean }
  }
  addresses: Array<{ label: string; street: string; city: string; zip: string }>
}

const nameFormat = z.string().trim().min(2).max(120)
const zipFormat = /^\d{4,10}$/

/** The pt-BR message of an expected refusal of `updateUserFn`, or `undefined` when it saved the user. */
function refusalMessage(result: Awaited<ReturnType<typeof updateUserFn>>): string | undefined {
  if (result === 'not-found') return 'Este usuário não faz mais parte da sua organização.'
  if (isForbidden(result)) return 'Você não tem permissão para alterar usuários desta organização.'
  return undefined
}

function emptyAddress() {
  return { label: '', street: '', city: '', zip: '' }
}

export function UserEditForm({ user }: { user: User }) {
  const [submitState, setSubmitState] = useState<{ status: 'idle' | 'success' | 'error'; message?: string }>({
    status: 'idle',
  })

  const defaultValues: UserFormValues = {
    name: user.name,
    preferences: { theme: 'system', notifications: { email: true, sms: true } },
    addresses: [],
  }

  const form = useForm({
    defaultValues,
    onSubmit: async ({ value }) => {
      setSubmitState({ status: 'idle' })
      // Every outcome shows something: the expected refusals by their message, any other failure (the api down, the
      // network) by a generic one, so the button never just stops.
      try {
        const result = await updateUserFn({ data: { id: user.id, name: value.name } })
        const refusal = refusalMessage(result)
        setSubmitState(refusal ? { status: 'error', message: refusal } : { status: 'success' })
      } catch {
        setSubmitState({ status: 'error', message: 'Não foi possível salvar o usuário. Tente de novo.' })
      }
    },
  })

  return (
    <div data-testid="user-edit-form">
      {submitState.status === 'error' && <p role="alert">{submitState.message}</p>}
      {submitState.status === 'success' && <p role="status">Usuário atualizado.</p>}

      <form
        onSubmit={(event) => {
          event.preventDefault()
          event.stopPropagation()
          void form.handleSubmit()
        }}
      >
        <form.Field
          name="name"
          validators={{
            onChange: ({ value }) =>
              nameFormat.safeParse(value).success ? undefined : 'Nome deve ter de 2 a 120 caracteres.',
          }}
        >
          {(field) => {
            const error = field.state.meta.errors[0]
            return (
              <Field invalid={Boolean(error)}>
                <FieldLabel>Nome</FieldLabel>
                <Input
                  value={field.state.value}
                  onChange={(event) => field.handleChange(event.target.value)}
                  onBlur={field.handleBlur}
                />
                {error ? (
                  <FieldError match>{String(error)}</FieldError>
                ) : (
                  <FieldDescription>Nome completo, de 2 a 120 caracteres.</FieldDescription>
                )}
              </Field>
            )
          }}
        </form.Field>

        <UserEmail email={user.email} />

        <form.Field name="preferences.theme">
          {(field) => (
            <Field>
              <FieldLabel>Tema</FieldLabel>
              <Select
                value={field.state.value}
                onValueChange={(value) => {
                  if (value) field.handleChange(value)
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="light">Claro</SelectItem>
                  <SelectItem value="dark">Escuro</SelectItem>
                  <SelectItem value="system">Sistema</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          )}
        </form.Field>

        <form.Field name="preferences.notifications.email">
          {(field) => (
            <Field>
              <FieldLabel className="flex items-center gap-2">
                <Checkbox checked={field.state.value} onCheckedChange={(checked) => field.handleChange(checked)} />
                Notificações por email
              </FieldLabel>
            </Field>
          )}
        </form.Field>

        <form.Field name="preferences.notifications.sms">
          {(field) => (
            <Field>
              <FieldLabel className="flex items-center gap-2">
                <Checkbox checked={field.state.value} onCheckedChange={(checked) => field.handleChange(checked)} />
                Notificações por SMS
              </FieldLabel>
            </Field>
          )}
        </form.Field>

        <form.Field name="addresses" mode="array">
          {(field) => (
            <fieldset>
              <legend>Endereços</legend>

              {field.state.value.map((_, index) => (
                <div key={index}>
                  <form.Field name={`addresses[${index}].label`}>
                    {(subField) => (
                      <Field>
                        <FieldLabel>Rótulo</FieldLabel>
                        <Input
                          value={subField.state.value}
                          onChange={(event) => subField.handleChange(event.target.value)}
                        />
                      </Field>
                    )}
                  </form.Field>

                  <form.Field name={`addresses[${index}].street`}>
                    {(subField) => (
                      <Field>
                        <FieldLabel>Rua</FieldLabel>
                        <Input
                          value={subField.state.value}
                          onChange={(event) => subField.handleChange(event.target.value)}
                        />
                      </Field>
                    )}
                  </form.Field>

                  <form.Field name={`addresses[${index}].city`}>
                    {(subField) => (
                      <Field>
                        <FieldLabel>Cidade</FieldLabel>
                        <Input
                          value={subField.state.value}
                          onChange={(event) => subField.handleChange(event.target.value)}
                        />
                      </Field>
                    )}
                  </form.Field>

                  <form.Field
                    name={`addresses[${index}].zip`}
                    validators={{
                      onChange: ({ value }) => (zipFormat.test(value) ? undefined : 'CEP deve ter de 4 a 10 dígitos.'),
                    }}
                  >
                    {(subField) => {
                      const error = subField.state.meta.errors[0]
                      return (
                        <Field invalid={Boolean(error)}>
                          <FieldLabel>CEP</FieldLabel>
                          <Input
                            value={subField.state.value}
                            onChange={(event) => subField.handleChange(event.target.value)}
                          />
                          {error && <FieldError match>{String(error)}</FieldError>}
                        </Field>
                      )
                    }}
                  </form.Field>

                  <Button type="button" variant="outline" onClick={() => field.removeValue(index)}>
                    Remover
                  </Button>
                </div>
              ))}

              <Button type="button" variant="outline" onClick={() => field.pushValue(emptyAddress())}>
                Adicionar endereço
              </Button>
            </fieldset>
          )}
        </form.Field>

        <DirtyFieldsIndicator form={form} />
        <SubmitButton form={form} />
      </form>

      <Link to="/users" search={FIRST_PAGE}>
        {vocabulary.users.back}
      </Link>
    </div>
  )
}

/**
 * The email, as text and never as a field: `PATCH /users/:id` takes no email (AUTHZ-01, gap L3b), since the row is one
 * identity shared by every organization of the user. Only the person changes it, through Better Auth's verified
 * `changeEmail`.
 */
export function UserEmail({ email }: { email: string }) {
  return (
    <dl data-testid="user-email">
      <dt>E-mail</dt>
      <dd>{email}</dd>
      <dd>O e-mail só pode ser trocado pela própria pessoa.</dd>
    </dl>
  )
}

function SubmitButton({ form }: { form: AnyFormApi }) {
  const [canSubmit, isSubmitting] = useSelector(form.store, (state) => [state.canSubmit, state.isSubmitting] as const, {
    compare: (a, b) => a[0] === b[0] && a[1] === b[1],
  })

  return (
    <Button type="submit" disabled={!canSubmit || isSubmitting} aria-disabled={!canSubmit || isSubmitting}>
      {isSubmitting ? 'Salvando…' : 'Salvar'}
    </Button>
  )
}

function DirtyFieldsIndicator({ form }: { form: AnyFormApi }) {
  const dirtyCount = useSelector(
    form.store,
    (state) => Object.values(state.fieldMeta).filter((meta) => meta?.isDirty).length,
  )

  return (
    <p aria-live="polite">
      {dirtyCount} {dirtyCount === 1 ? 'alteração não salva' : 'alterações não salvas'}
    </p>
  )
}
