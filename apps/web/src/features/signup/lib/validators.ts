const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const ZIP_FORMAT = /^\d{4,10}$/

export function validateName(value: string): string | undefined {
  const trimmed = value.trim()
  if (trimmed.length < 2) return 'Name must be at least 2 characters.'
  if (trimmed.length > 120) return 'Name must be at most 120 characters.'
  return undefined
}

export function validateEmailFormat(value: string): string | undefined {
  if (!EMAIL_FORMAT.test(value.trim())) return 'Enter a valid email address.'
  return undefined
}

export function validateZip(value: string): string | undefined {
  if (!ZIP_FORMAT.test(value.trim())) return 'ZIP must be 4 to 10 digits.'
  return undefined
}
