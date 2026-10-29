import { useId } from 'react'
import { useSignUpForm } from '../hooks/use-sign-up-form'
import { validateEmailFormat, validateName, validatePassword } from '../lib/validators'
import './auth-form.css'
import { FieldMessage } from './field-message'
import { SubmitButton } from './submit-button'

export function SignUpForm() {
  const { form, formError } = useSignUpForm()

  const nameId = useId()
  const emailId = useId()
  const passwordId = useId()

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        void form.handleSubmit()
      }}
    >
      {formError ? (
        <p className="form-error" role="alert">
          {formError}
        </p>
      ) : null}

      <div className="field">
        <label htmlFor={nameId}>Name</label>
        <form.Field name="name" validators={{ onChange: ({ value }) => validateName(value) }}>
          {(field) => (
            <>
              <input
                id={nameId}
                type="text"
                autoComplete="name"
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
        <form.Field name="email" validators={{ onChange: ({ value }) => validateEmailFormat(value) }}>
          {(field) => (
            <>
              <input
                id={emailId}
                type="email"
                autoComplete="email"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
                onBlur={field.handleBlur}
                aria-invalid={field.state.meta.errors.length > 0}
                aria-describedby={`${emailId}-message`}
              />
              <FieldMessage id={`${emailId}-message`} error={field.state.meta.errors[0]} />
            </>
          )}
        </form.Field>
      </div>

      <div className="field">
        <label htmlFor={passwordId}>Password</label>
        <form.Field name="password" validators={{ onChange: ({ value }) => validatePassword(value) }}>
          {(field) => (
            <>
              <input
                id={passwordId}
                type="password"
                autoComplete="new-password"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
                onBlur={field.handleBlur}
                aria-invalid={field.state.meta.errors.length > 0}
                aria-describedby={`${passwordId}-message`}
              />
              <FieldMessage id={`${passwordId}-message`} error={field.state.meta.errors[0]} />
            </>
          )}
        </form.Field>
      </div>

      <SubmitButton form={form} label="Create account" pendingLabel="Creating account…" />
    </form>
  )
}
