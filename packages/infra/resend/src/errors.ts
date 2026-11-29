export class ResendConfigurationError extends Error {
  override readonly name = 'ResendConfigurationError'
  constructor(readonly missing: readonly string[]) {
    super(`Resend is not configured. Missing: ${missing.join(', ')}`)
  }
}

/** `status` is 0 when no answer arrived; `message` never carries the html or the address. */
export class ResendError extends Error {
  override readonly name = 'ResendError'
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    options?: { cause?: unknown },
  ) {
    super(message, options)
  }
}

const stringField = (body: unknown, key: string): string | undefined => {
  if (typeof body !== 'object' || body === null) return undefined
  const value = (body as Record<string, unknown>)[key]
  return typeof value === 'string' ? value : undefined
}

/** Reads Resend's `{ statusCode, name, message }` error body; any other body falls back to the status. */
export const resendErrorFromAnswer = (status: number, body: unknown): ResendError =>
  new ResendError(
    status,
    stringField(body, 'name') ?? `http_${status}`,
    stringField(body, 'message') ?? `Resend answered ${status}`,
  )

export const resendNetworkError = (cause: unknown): ResendError =>
  new ResendError(0, 'network_error', 'Resend could not be reached', { cause })
