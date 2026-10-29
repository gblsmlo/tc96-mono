interface AuthErrorLike {
  code?: string | null
  message?: string | null
}

/** Better Auth error codes this flow can hit, from its base `emailAndPassword` routes. */
const MESSAGES: Record<string, string> = {
  INVALID_EMAIL: 'Enter a valid email address.',
  INVALID_PASSWORD: 'Enter a password.',
  PASSWORD_TOO_SHORT: 'Password must be at least 8 characters.',
  PASSWORD_TOO_LONG: 'Password must be at most 128 characters.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'This email is already registered. Try signing in instead.',
  INVALID_EMAIL_OR_PASSWORD: 'Wrong email or password.',
}

export function authErrorMessage(error: AuthErrorLike | null | undefined, fallback: string): string {
  if (!error) return fallback
  return (error.code && MESSAGES[error.code]) || error.message || fallback
}
