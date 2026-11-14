import { Checkbox } from '@tc96/ui/checkbox'
import { Field, FieldDescription, FieldError, FieldLabel } from '@tc96/ui/field'
import { Form } from '@tc96/ui/form'
import { Input } from '@tc96/ui/input'
import { Label } from '@tc96/ui/label'
import { Radio, RadioGroup } from '@tc96/ui/radio-group'
import { useId } from 'react'
import type { FormExampleFormApi } from '../hooks/use-form-example-form'
import { DEMO_TAKEN_EMAILS, emailTakenMessage, isEmailAvailable } from '../lib/email-availability'
import { fieldErrorMessage } from '../lib/field-error-message'
import { formExampleEmailSchema, formExampleNameSchema, formExampleThemes } from '../lib/form-example-schema'
import { AddressFields } from './address-fields'
import { RequiredFieldsProgress } from './required-fields-progress'
import { SubmitButton } from './submit-button'

const themeLabels = { light: 'Light', dark: 'Dark', system: 'System' } as const

type FormExampleFormProps = {
  form: FormExampleFormApi
}

/** The fields of the form example; the whole schema validates on submit (see `formExampleFormOptions`). */
export function FormExampleForm({ form }: FormExampleFormProps) {
  const themeLegendId = useId()
  const notificationsLegendId = useId()

  return (
    <Form
      className="flex flex-col gap-6"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        void form.handleSubmit()
      }}
    >
      <RequiredFieldsProgress form={form} />

      <form.Field name="name" validators={{ onChange: formExampleNameSchema }}>
        {(field) => {
          const error = fieldErrorMessage(field.state.meta.errors)
          return (
            <Field invalid={error !== undefined} name={field.name}>
              <FieldLabel>Name</FieldLabel>
              <Input
                autoComplete="name"
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.target.value)}
                placeholder="Jane Doe"
                type="text"
                value={field.state.value}
              />
              {error ? <FieldError match>{error}</FieldError> : null}
            </Field>
          )
        }}
      </form.Field>

      <form.Field
        name="email"
        validators={{
          onBlur: formExampleEmailSchema,
          // Runs only when the sync onBlur check passes, after the debounce; the list is a demo (email-availability.ts).
          onBlurAsyncDebounceMs: 300,
          onBlurAsync: async ({ value }) => ((await isEmailAvailable(value)) ? undefined : emailTakenMessage),
        }}
      >
        {(field) => {
          const error = fieldErrorMessage(field.state.meta.errors)
          return (
            <Field invalid={error !== undefined} name={field.name}>
              <FieldLabel>Email</FieldLabel>
              <Input
                autoComplete="email"
                inputMode="email"
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.target.value)}
                placeholder="you@example.com"
                type="email"
                value={field.state.value}
              />
              {field.state.meta.isValidating ? (
                <FieldDescription aria-live="polite">Checking availability…</FieldDescription>
              ) : error ? (
                <FieldError match>{error}</FieldError>
              ) : (
                <FieldDescription>Demo check on blur: {DEMO_TAKEN_EMAILS[0]} is already taken.</FieldDescription>
              )}
            </Field>
          )
        }}
      </form.Field>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-4 font-semibold text-sm">Preferences</legend>

        <form.Field name="preferences.theme">
          {(field) => (
            <div className="flex flex-col gap-2">
              <span className="font-medium text-sm" id={themeLegendId}>
                Theme
              </span>
              <RadioGroup
                aria-labelledby={themeLegendId}
                className="flex-row gap-4"
                onValueChange={(value) => field.handleChange(value)}
                value={field.state.value}
              >
                {formExampleThemes.map((theme) => (
                  <Label key={theme}>
                    <Radio value={theme} />
                    {themeLabels[theme]}
                  </Label>
                ))}
              </RadioGroup>
            </div>
          )}
        </form.Field>

        <div className="flex flex-col gap-2">
          <span className="font-medium text-sm" id={notificationsLegendId}>
            Notifications
          </span>
          <div aria-labelledby={notificationsLegendId} className="flex gap-4" role="group">
            <form.Field name="preferences.notifications.email">
              {(field) => (
                <Label>
                  <Checkbox checked={field.state.value} onCheckedChange={(checked) => field.handleChange(checked)} />
                  Email
                </Label>
              )}
            </form.Field>
            <form.Field name="preferences.notifications.sms">
              {(field) => (
                <Label>
                  <Checkbox checked={field.state.value} onCheckedChange={(checked) => field.handleChange(checked)} />
                  SMS
                </Label>
              )}
            </form.Field>
          </div>
        </div>
      </fieldset>

      <AddressFields form={form} />

      <SubmitButton form={form} />
    </Form>
  )
}
