import type { ReactNode } from 'react'
import type { AuthBaseProps, AuthCommonLabels, AuthFieldErrors, AuthProvider } from '../shared/types'

export interface Login6Values {
  email: string
  password: string
}

export interface Login6Labels extends AuthCommonLabels {
  description: string
  forgotPassword: string
  mediaLabel: string
  noAccount: string
  signup: string
  submit: string
  title: string
}

export interface Login6Props extends AuthBaseProps<Login6Labels> {
  /**
   * Error message per field, matched to the field by name; each one shows under
   * its field and the first invalid control takes focus.
   */
  fieldErrors?: AuthFieldErrors<Login6Values>
  /**
   * Where the link to recover the password goes; without it the link is not
   * rendered.
   */
  forgotPasswordHref?: string
  /**
   * Content of the pane beside the form (an image, a gradient), hidden on small
   * screens.
   */
  media?: ReactNode
  /** Called with the `id` of the provider button the user chose. */
  onProviderSelect?: (id: string) => void
  /**
   * Called with the form values after the browser validates them; never called
   * while `pending`.
   */
  onSubmit: (values: Login6Values) => void
  /**
   * Providers offered as buttons above the form; none renders no buttons and no
   * separator.
   */
  providers?: AuthProvider[]
  /** Shows the provider buttons; they are also hidden when `providers` is empty. */
  showProviders?: boolean
  /** Where the link to sign up goes; without it the link is not rendered. */
  signupHref?: string
}
