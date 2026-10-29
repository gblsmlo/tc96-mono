export type SignupFormValues = {
  name: string
  email: string
  preferences: {
    theme: 'light' | 'dark' | 'system'
    notifications: {
      email: boolean
      sms: boolean
    }
  }
  addresses: Array<{
    label: string
    street: string
    city: string
    zip: string
  }>
}

export const defaultSignupFormValues: SignupFormValues = {
  name: '',
  email: '',
  preferences: {
    theme: 'system',
    notifications: {
      email: true,
      sms: false,
    },
  },
  addresses: [],
}
