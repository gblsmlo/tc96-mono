import { Checkbox } from '@tc96/ui/checkbox'
import { Field, FieldDescription, FieldError, FieldLabel } from '@tc96/ui/field'
import { Form } from '@tc96/ui/form'
import { Input } from '@tc96/ui/input'
import { Label } from '@tc96/ui/label'
import { Radio, RadioGroup } from '@tc96/ui/radio-group'
import type { FormExampleFormApi } from '../hooks/use-form-example-form'
import { DEMO_TAKEN_EMAILS } from '../lib/email-availability'
import { fieldErrorMessage } from '../lib/field-error-message'
import { emailFieldValidators, nameFieldListeners, nameFieldValidators } from '../lib/form-example-field-validators'
import { formExampleThemes } from '../lib/form-example-schema'
import { AddressFields } from './address-fields'
import { RequiredFieldsProgress } from './required-fields-progress'
import { SubmitButton } from './submit-button'

const themeLabels = { light: 'Light', dark: 'Dark', system: 'System' } as const

const legendClassName = 'mb-3 font-medium text-sm'

type FormExampleFormProps = {
  form: FormExampleFormApi
}

/** The fields of the form example; the whole schema validates on submit (see `formExampleFormOptions`). */
export function FormExampleForm({ form }: FormExampleFormProps) {
  return (
    <Form
      className="flex flex-col gap-6"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        // The element rides along as submit meta, so an invalid submit can focus its first invalid field.
        void form.handleSubmit({ formElement: event.currentTarget })
      }}
    >
      <RequiredFieldsProgress form={form} />

      <form.Field listeners={nameFieldListeners} name="name" validators={nameFieldValidators}>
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

      <form.Field name="email" validators={emailFieldValidators}>
        {(field) => {
          const error = fieldErrorMessage(field.state.meta.errors)
          const { isValidating } = field.state.meta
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
              <FieldDescription>
                {isValidating
                  ? 'Checking availability…'
                  : `Demo availability check: ${DEMO_TAKEN_EMAILS[0]} is already taken.`}
              </FieldDescription>
              {error && !isValidating ? <FieldError match>{error}</FieldError> : null}
              {/* Always mounted, so screen readers announce each change of the check's state. */}
              <p aria-live="polite" className="sr-only" role="status">
                {isValidating ? 'Checking availability…' : (error ?? '')}
              </p>
            </Field>
          )
        }}
      </form.Field>

      <fieldset className="flex min-w-0 flex-col gap-5">
        <legend className="mb-4 font-semibold text-sm">Preferences</legend>

        <form.Field name="preferences.theme">
          {(field) => (
            <fieldset className="min-w-0">
              <legend className={legendClassName}>Theme</legend>
              <RadioGroup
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
            </fieldset>
          )}
        </form.Field>

        <fieldset className="min-w-0">
          <legend className={legendClassName}>Notifications</legend>
          <div className="flex gap-4">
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
        </fieldset>
      </fieldset>

      <AddressFields form={form} />

      <SubmitButton form={form} />
    </Form>
  )
}
