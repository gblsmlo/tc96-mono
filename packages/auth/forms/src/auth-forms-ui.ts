import type { AuthFeedbackToast } from '@tc96/auth-actions'
import type { ComponentType, FormEventHandler, InputHTMLAttributes, ReactNode } from 'react'

/**
 * The UI the consumer injects through `AuthFormsProvider`: the forms import no UI kit. The names and props are the
 * ones the COSS components of the consumer take (`Form`, `Field`, `FieldLabel`, `FieldError`, `Input`, `Button`).
 */
export type AuthFormsUi = {
  Form: ComponentType<{ className?: string; noValidate?: boolean; onSubmit: FormEventHandler; children: ReactNode }>
  /** `invalid` when the field has an error; `name` is the field's. */
  Field: ComponentType<{ invalid?: boolean; name?: string; children: ReactNode }>
  FieldLabel: ComponentType<{ children: ReactNode }>
  /**
   * Rendered only when the field has an error, with `match` and the first error as children. `id`, when given, goes on
   * the element: the password reset forms point their input's `aria-describedby` at it.
   */
  FieldError: ComponentType<{ id?: string; match?: boolean; children: ReactNode }>
  Input: ComponentType<InputHTMLAttributes<HTMLInputElement>>
  Button: ComponentType<{ type?: 'submit' | 'button'; loading?: boolean; children: ReactNode }>
  /** The password field (with a show/hide toggle, say); without it, `Input` with `type="password"`. */
  PasswordInput?: ComponentType<InputHTMLAttributes<HTMLInputElement>>
  /** Shows a toast (COSS `toastManager.add`); without it, the forms show none. */
  notify?: (toast: AuthFeedbackToast) => void
}
