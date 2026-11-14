// Demo only, not a live check: the form example has no backend to ask, so availability is decided against this
// in-memory list, behind a simulated network delay. A real form calls its api here.
export const DEMO_TAKEN_EMAILS: readonly string[] = ['taken@example.com', 'admin@tc96.dev', 'jane.doe@example.com']

export const DEMO_EMAIL_CHECK_DELAY_MS = 600

export const emailTakenMessage = 'This email is already taken.'

/** Resolves `true` when the email is not in the demo list, ignoring case and surrounding spaces. */
export async function isEmailAvailable(email: string, delayMs = DEMO_EMAIL_CHECK_DELAY_MS): Promise<boolean> {
  if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs))
  return !DEMO_TAKEN_EMAILS.includes(email.trim().toLowerCase())
}
