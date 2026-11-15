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
 * The path segments after which a secret follows: Better Auth's reset link is `GET /api/auth/reset-password/<token>`
 * (its only route with a secret in the path; the verification link carries its token in the query, which no span or
 * log line reads). `verify-email` and `magic-link` cover the same shape if a plugin or an app puts a token there.
 */
const SECRET_SEGMENT = /(?<![a-z0-9])(?:reset-password|verify-email|magic-link)(?![a-z0-9_])/i

/** `%XX` decoded until the text stops changing (at most 4 rounds), leniently: a malformed escape stays as it is. */
const decodeLeniently = (text: string) => {
  let current = text
  for (let round = 0; round < 4; round += 1) {
    const next = current.replace(/%([0-9a-f]{2})/gi, (_, hex: string) => String.fromCharCode(Number.parseInt(hex, 16)))
    if (next === current) break
    current = next
  }
  return current
}

/**
 * A request path safe for a span name, a span attribute or a log line. On the decoded path, everything after a
 * secret-bearing segment becomes `/[redacted]`, whatever separates them, so a mangled link (`reset-password//<token>`,
 * `reset-password%2F<token>`, `reset-password;x=1/<token>`) does not leak its token either:
 * `/api/auth/reset-password/abc` → `/api/auth/reset-password/[redacted]`. A path without one comes back unchanged.
 */
export const redactPath = (pathname: string) => {
  const decoded = decodeLeniently(pathname)
  const match = SECRET_SEGMENT.exec(decoded)
  if (!match) return pathname
  const end = match.index + match[0].length
  // Only separators after it (`/reset-password/`): nothing to hide.
  if (!/[^/;\\\s]/.test(decoded.slice(end))) return pathname
  return `${decoded.slice(0, end)}/${REDACTED}`
}
