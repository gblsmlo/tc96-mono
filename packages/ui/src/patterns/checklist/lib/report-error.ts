export function reportChecklistError(error: unknown, onError: ((error: unknown) => void) | undefined): void {
  if (onError) {
    onError(error)
    return
  }
  throw error
}

export function withChecklistError<Args extends unknown[]>(
  handler: ((...args: Args) => unknown) | undefined,
  onError: ((error: unknown) => void) | undefined,
): ((...args: Args) => void) | undefined {
  if (!handler) return undefined

  return (...args) => {
    try {
      const result = handler(...args)
      if (result instanceof Promise) {
        void result.catch((error: unknown) => {
          reportChecklistError(error, onError)
        })
      }
    } catch (error) {
      reportChecklistError(error, onError)
    }
  }
}
