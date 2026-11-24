import type { ReactNode } from 'react'
import type { AuthBaseProps, AuthCommonLabels, AuthFieldErrors } from '../shared/types'

export interface ForgotPassword6Values {
  email: string
}

export interface ForgotPassword6Labels extends Pick<AuthCommonLabels, 'email' | 'errorTitle'> {
  backToLogin: string
  description: string
  mediaLabel: string
  sentDescription: (destination?: string) => string
  sentTitle: string
  submit: string
  title: string
  useAnotherEmail: string
}

export interface ForgotPassword6Props extends AuthBaseProps<ForgotPassword6Labels> {
  destination?: string
  fieldErrors?: AuthFieldErrors<ForgotPassword6Values>
  loginHref?: string
  media?: ReactNode
  onReset?: () => void
  onSubmit: (values: ForgotPassword6Values) => void
  sent?: boolean
}
