/**
 * The message to show for a field: its first error. A Standard Schema validator yields issues (`{ message }`), a
 * function validator may yield a string; both are read here, so the components never care which one ran.
 */
export function fieldErrorMessage(errors: readonly unknown[]): string | undefined {
  for (const error of errors) {
    if (typeof error === 'string' && error.length > 0) return error
    if (typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string') {
      return error.message
    }
  }
  return undefined
}
