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
