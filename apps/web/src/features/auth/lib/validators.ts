const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Better Auth's default `minPasswordLength`/`maxPasswordLength` for `emailAndPassword`. */
const MIN_PASSWORD_LENGTH = 8
const MAX_PASSWORD_LENGTH = 128

export function validateEmailFormat(value: string): string | undefined {
  if (!EMAIL_FORMAT.test(value.trim())) return 'Enter a valid email address.'
  return undefined
}

export function validateName(value: string): string | undefined {
  if (value.trim().length === 0) return 'Enter your name.'
  return undefined
}

export function validatePassword(value: string): string | undefined {
  if (value.length < MIN_PASSWORD_LENGTH) return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`
  if (value.length > MAX_PASSWORD_LENGTH) return `Password must be at most ${MAX_PASSWORD_LENGTH} characters.`
  return undefined
}
