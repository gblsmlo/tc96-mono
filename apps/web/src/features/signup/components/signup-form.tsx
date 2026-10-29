import { useId, useState } from 'react'
import { useSignupForm } from '../hooks/use-signup-form'
import './signup-form.css'
import { checkEmailAvailability } from '../lib/check-email-availability'
import { validateEmailFormat, validateName } from '../lib/validators'
import type { SignupFormValues } from '../types'
import { AddressFields } from './address-fields'
import { FieldMessage } from './field-message'
import { RequiredFieldsProgress } from './required-fields-progress'
import { SubmitButton } from './submit-button'
import { SuccessPanel } from './success-panel'

export function SignupForm() {
  const [submitted, setSubmitted] = useState<SignupFormValues | null>(null)
  const form = useSignupForm((values) => setSubmitted(values))

  const nameId = useId()
  const emailId = useId()
  const themeId = useId()
  const notificationsLegendId = useId()

  if (submitted) {
    return (
      <SuccessPanel
        values={submitted}
        onReset={() => {
          setSubmitted(null)
          form.reset()
        }}
      />
    )
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        void form.handleSubmit()
      }}
    >
      <RequiredFieldsProgress form={form} />

      <div className="field">
        <label htmlFor={nameId}>Name</label>
        <form.Field name="name" validators={{ onChange: ({ value }) => validateName(value) }}>
          {(field) => (
            <>
              <input
                id={nameId}
                type="text"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
                onBlur={field.handleBlur}
                aria-invalid={field.state.meta.errors.length > 0}
                aria-describedby={`${nameId}-message`}
              />
              <FieldMessage id={`${nameId}-message`} error={field.state.meta.errors[0]} />
            </>
          )}
        </form.Field>
      </div>

      <div className="field">
        <label htmlFor={emailId}>Email</label>
        <form.Field
          name="email"
          validators={{
            onChange: ({ value }) => validateEmailFormat(value),
            onChangeAsyncDebounceMs: 500,
            onChangeAsync: async ({ value }) => {
              if (validateEmailFormat(value) !== undefined) return undefined
              const available = await checkEmailAvailability(value)
              return available ? undefined : 'This email is already taken.'
            },
          }}
        >
          {(field) => (
            <>
              <input
                id={emailId}
                type="email"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
                onBlur={field.handleBlur}
                aria-invalid={field.state.meta.errors.length > 0}
                aria-describedby={`${emailId}-message`}
              />
              <FieldMessage
                id={`${emailId}-message`}
                error={field.state.meta.errors[0]}
                pending={field.state.meta.isValidating}
                pendingLabel="Checking availability…"
              />
            </>
          )}
        </form.Field>
      </div>

      <fieldset>
        <legend>Preferences</legend>

        <div className="field">
          <label htmlFor={themeId}>Theme</label>
          <form.Field name="preferences.theme">
            {(field) => (
              <select
                id={themeId}
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value as SignupFormValues['preferences']['theme'])}
              >
                <option value="light">Light</option>
                <option value="dark">Dark</option>
                <option value="system">System</option>
              </select>
            )}
          </form.Field>
        </div>

        <div className="field">
          <span id={notificationsLegendId}>Notifications</span>
          <div role="group" aria-labelledby={notificationsLegendId}>
            <form.Field name="preferences.notifications.email">
              {(field) => (
                <label>
                  <input
                    type="checkbox"
                    checked={field.state.value}
                    onChange={(event) => field.handleChange(event.target.checked)}
                  />
                  Email
                </label>
              )}
            </form.Field>
            <form.Field name="preferences.notifications.sms">
              {(field) => (
                <label>
                  <input
                    type="checkbox"
                    checked={field.state.value}
                    onChange={(event) => field.handleChange(event.target.checked)}
                  />
                  SMS
                </label>
              )}
            </form.Field>
          </div>
        </div>
      </fieldset>

      <AddressFields form={form} />

      <SubmitButton form={form} />
    </form>
  )
}
