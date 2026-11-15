const REDACTED = '[redacted]'
const MAX_DEPTH = 4

/** `sessionId` and `keyword` stay readable; `apiKey`, `sessionToken` and `password` do not. */
const SENSITIVE_KEY = /authorization|cookie|token|secret|password|credential|otp|private|api[-_]?key/i

export const sanitize = (value: unknown, depth = 0): unknown => {
  if (depth > MAX_DEPTH) return '[truncated]'

  if (value instanceof Error) {
    return { name: value.name, message: value.message, stack: value.stack }
  }
  if (value instanceof Date) return value.toISOString()
  if (typeof value === 'bigint') return value.toString()
  if (value instanceof Map) return sanitize(Object.fromEntries(value), depth)
  if (value instanceof Set) return sanitize([...value], depth)
  if (Array.isArray(value)) return value.map((item) => sanitize(item, depth + 1))

  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, SENSITIVE_KEY.test(key) ? REDACTED : sanitize(item, depth + 1)]),
    )
  }

  return value
}

/**
 * Path segments whose next segment is a secret: Better Auth's reset link is `GET /api/auth/reset-password/<token>`
 * (its only route with a secret in the path; the verification link carries its token in the query, which no span or
 * log line reads). `verify-email` and `magic-link` cover the same shape if a plugin or an app puts a token there.
 */
const SECRET_PARENT_SEGMENT = /^(reset-password|verify-email|magic-link)$/i

/**
 * A request path safe for a span name, a span attribute or a log line: the segment after a secret-bearing one is
 * replaced by `[redacted]` (`/api/auth/reset-password/abc` → `/api/auth/reset-password/[redacted]`).
 */
export const redactPath = (pathname: string) =>
  pathname
    .split('/')
    .map((segment, index, segments) =>
      index > 0 && segment !== '' && SECRET_PARENT_SEGMENT.test(decodeSegment(segments[index - 1] ?? ''))
        ? REDACTED
        : segment,
    )
    .join('/')

const decodeSegment = (segment: string) => {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}
