import type { ReactNode } from 'react'
import type {
  AuthBaseProps,
  AuthCommonLabels,
  AuthFieldErrors,
  AuthNewPasswordLabels,
  AuthPasswordSuggestion,
} from '../shared/types'

export interface ResetPassword6Values {
  password: string
}

export interface ResetPassword6Labels
  extends Pick<AuthCommonLabels, 'errorTitle' | 'hidePassword' | 'showPassword'>, AuthNewPasswordLabels {
  backToLogin: string
  description: string
  mediaLabel: string
  newPassword: string
  submit: string
  title: string
}

export interface ResetPassword6Props extends AuthBaseProps<ResetPassword6Labels> {
  /**
   * Error message per field, matched to the field by name; each one shows under
   * its field and the first invalid control takes focus.
   */
  fieldErrors?: AuthFieldErrors<ResetPassword6Values>
  /** Where the link to sign in goes; without it the link is not rendered. */
  loginHref?: string
  /**
   * Content of the pane beside the form (an image, a gradient), hidden on small
   * screens.
   */
  media?: ReactNode
  /**
   * Called with the form values after the browser validates them; never called
   * while `pending`.
   */
  onSubmit: (values: ResetPassword6Values) => void
  /** Minimum length the new password must have. */
  passwordMinLength?: number
  /**
   * Character types listed as live feedback under the new password; empty hides
   * the list.
   */
  passwordSuggestions?: AuthPasswordSuggestion[]
}
