import type { ReactNode } from 'react'
import type { AuthBaseProps, AuthCommonLabels, AuthFieldErrors } from '../shared/types'

export interface ForgotPassword6Values {
  email: string
}

export interface ForgotPassword6Labels extends Pick<AuthCommonLabels, 'email' | 'errorTitle'> {
  backToLogin: string
  description: string
  didNotReceive: string
  mediaLabel: string
  resend: string
  resendIn: (seconds: number) => string
  sentDescription: (destination?: string) => string
  sentTitle: string
  submit: string
  title: string
}

export interface ForgotPassword6Props extends AuthBaseProps<ForgotPassword6Labels> {
  /**
   * E-mail the link was sent to, named in the description; without it the text
   * is generic.
   */
  destination?: string
  /**
   * Error message per field, matched to the field by name; each one shows under
   * its field and the first invalid control takes focus.
   */
  fieldErrors?: AuthFieldErrors<ForgotPassword6Values>
  /** Where the link to sign in goes; without it the link is not rendered. */
  loginHref?: string
  /**
   * Content of the pane beside the form (an image, a gradient), hidden on small
   * screens.
   */
  media?: ReactNode
  /**
   * Called when the user asks to send the link again; without it the resend is
   * not rendered.
   */
  onResend?: () => void
  /**
   * Called with the form values after the browser validates them; never called
   * while `pending`.
   */
  onSubmit: (values: ForgotPassword6Values) => void
  /**
   * Seconds left before the resend is available; 0 enables it. The consumer
   * runs the countdown.
   */
  resendIn?: number
  /** Replaces the form with the confirmation message. */
  sent?: boolean
}
