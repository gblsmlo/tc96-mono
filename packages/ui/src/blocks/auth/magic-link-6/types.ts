import type { ReactNode } from 'react'
import type { AuthBaseProps, AuthCommonLabels, AuthFieldErrors, AuthProvider } from '../shared/types'

export interface MagicLink6Values {
  email: string
}

export interface MagicLink6Labels extends Pick<
  AuthCommonLabels,
  'email' | 'errorTitle' | 'providerContinue' | 'providersGroup' | 'providersSeparator'
> {
  description: string
  didNotReceive: string
  mediaLabel: string
  noAccount: string
  resend: string
  resendIn: (seconds: number) => string
  sentDescription: (destination?: string) => string
  sentTitle: string
  signup: string
  submit: string
  title: string
  useAnotherEmail: string
}

export interface MagicLink6Props extends AuthBaseProps<MagicLink6Labels> {
  /**
   * E-mail the link or code was sent to, named in the description; without it
   * the text is generic.
   */
  destination?: string
  /**
   * Error message per field, matched to the field by name; each one shows under
   * its field and the first invalid control takes focus.
   */
  fieldErrors?: AuthFieldErrors<MagicLink6Values>
  /**
   * Content of the pane beside the form (an image, a gradient), hidden on small
   * screens.
   */
  media?: ReactNode
  /** Called with the `id` of the provider button the user chose. */
  onProviderSelect?: (id: string) => void
  /**
   * Called when the user asks to send the link or code again; without it the
   * resend is not rendered.
   */
  onResend?: () => void
  /** Called when the user asks to go back and use another e-mail. */
  onReset?: () => void
  /**
   * Called with the form values after the browser validates them; never called
   * while `pending`.
   */
  onSubmit: (values: MagicLink6Values) => void
  /**
   * Providers offered as buttons above the form; none renders no buttons and no
   * separator.
   */
  providers?: AuthProvider[]
  /** Shows the provider buttons; they are also hidden when `providers` is empty. */
  showProviders?: boolean
  /** Where the link to sign up goes; without it the link is not rendered. */
  signupHref?: string
  /**
   * Seconds left before the resend is available; 0 enables it. The consumer
   * runs the countdown.
   */
  resendIn?: number
  /** Replaces the form with the confirmation message. */
  sent?: boolean
}
