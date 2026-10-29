const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Better Auth's default `minPasswordLength`/`maxPasswordLength` for `emailAndPassword`. */
const MIN_PASSWORD_LENGTH = 8
const MAX_PASSWORD_LENGTH = 128

export function validateEmailFormat(value: string): string | undefined {
  if (!EMAIL_FORMAT.test(value.trim())) return 'Informe um e-mail válido.'
  return undefined
}

export function validateName(value: string): string | undefined {
  if (value.trim().length === 0) return 'Informe seu nome.'
  return undefined
}

export function validateRequiredPassword(value: string): string | undefined {
  if (value.length === 0) return 'Informe sua senha.'
  return undefined
}

export function validatePassword(value: string): string | undefined {
  if (value.length < MIN_PASSWORD_LENGTH) return `A senha precisa ter ao menos ${MIN_PASSWORD_LENGTH} caracteres.`
  if (value.length > MAX_PASSWORD_LENGTH) return `A senha pode ter no máximo ${MAX_PASSWORD_LENGTH} caracteres.`
  return undefined
}
