// Demo only, not a live check: the form example has no backend to ask, so availability is decided against this
// in-memory list, behind a simulated network delay. A real form calls its api here, with the same `signal`.
export const DEMO_TAKEN_EMAILS: readonly string[] = ['taken@example.com', 'admin@tc96.dev', 'jane.doe@example.com']

export const DEMO_EMAIL_CHECK_DELAY_MS = 600

export const emailTakenMessage = 'This email is already taken.'

export type EmailAvailabilityOptions = {
  /** The simulated network delay. */
  delayMs?: number
  /** Aborting cancels the pending check and rejects with the signal's reason. */
  signal?: AbortSignal
}

/** Resolves `true` when the email is not in the demo list, ignoring case and surrounding spaces. */
export function isEmailAvailable(
  email: string,
  { delayMs = DEMO_EMAIL_CHECK_DELAY_MS, signal }: EmailAvailabilityOptions = {},
): Promise<boolean> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason)
      return
    }
    const onAbort = () => {
      clearTimeout(timer)
      reject(signal?.reason)
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve(!DEMO_TAKEN_EMAILS.includes(email.trim().toLowerCase()))
    }, delayMs)
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}
