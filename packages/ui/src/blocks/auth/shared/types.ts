import type { RenderLink } from '@tc96/ui/render-anchor'
import type { ReactNode } from 'react'

export type AuthRenderLink = RenderLink

export interface AuthProvider {
  icon?: ReactNode
  id: string
  label: string
}

export type AuthFieldErrors<TValues> = Partial<Record<keyof TValues, string>>

export type AuthPasswordSuggestion = 'lowercase' | 'uppercase' | 'number' | 'symbol'

export interface AuthCommonLabels {
  email: string
  errorTitle: string
  hidePassword: string
  password: string
  providerContinue: (label: string) => string
  providersGroup: string
  providersSeparator: string
  showPassword: string
}

export interface AuthNewPasswordLabels {
  confirmPassword: string
  passwordMismatch: string
  suggestionLowercase: string
  suggestionMet: string
  suggestionMissing: string
  suggestionNumber: string
  suggestionSymbol: string
  suggestionUppercase: string
}

export interface AuthBaseProps<TLabels> {
  /**
   * Message shown in an error Alert above the form; the first invalid control
   * or the alert takes focus when it appears.
   */
  error?: string
  /**
   * Overrides the default (Portuguese) labels; a key left out keeps its
   * default.
   */
  labels?: Partial<TLabels>
  /** Brand mark rendered above the title. */
  logo?: ReactNode
  /**
   * True while the consumer submits: disables the submit button with a loading
   * state and ignores another submit.
   */
  pending?: boolean
  /**
   * Renders a link to an href as the element a button or link uses (for the
   * consumer's router); the default is a plain anchor.
   */
  renderLink?: AuthRenderLink
}
