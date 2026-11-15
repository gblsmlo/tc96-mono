// Characters the URL parser rewrites or drops (a tab or newline is removed, `\` becomes `/`), so `/\evil` or
// `/<tab>/evil` would become `//evil`: a value holding one is refused, not repaired.
const REWRITTEN_BY_THE_PARSER = /[\u0000-\u001f\u007f\\]/
/** An absolute URL with an http(s) scheme; anything else that does not start with `/` is refused. */
const ABSOLUTE_HTTP = /^https?:\/\//i
/** Longer than any page of an app needs, with its origin; a longer value falls back to the home. */
const MAX_REDIRECT_LENGTH = 4096
/** Percent-decodings tried before giving up: a value still changing after these is refused. */
const MAX_DECODINGS = 4

// `new URL` in a try, not `URL.parse`: this runs in the browser too, and `URL.parse` is missing from browsers older
// than 2024.
const parse = (value: string, base: string): URL | null => {
  try {
    return new URL(value, base)
  } catch {
    return null
  }
}

/**
 * Where to send the visitor back to, on `appUrl`'s origin only: `value` (a `?redirect=`, a path or an absolute URL)
 * as asked, or the home of `appUrl` (its origin with `/`) when it could lead anywhere else.
 *
 * Takes a path that starts with `/` (resolved on `appUrl`'s origin) or an absolute `http:`/`https:` URL. Falls back
 * to the home when `value` is missing or empty, longer than 4096 characters, holds a control character or `\`, has
 * another scheme (`javascript:`, `data:`, `blob:`) or credentials, or when the value or any of its percent-decoded
 * forms (decoded until it stops changing, at most 4 times) resolves to another origin or to a pathname that starts with
 * `//` or holds `\`. So `//evil`, `/\evil`, `https://evil`, `/..//evil` (its pathname normalises to `//evil`),
 * `/%2e%2e%2f%2fevil` and the double-encoded `/%252F%252Fevil` all come back home: no reader that decodes the URL
 * again can find another host. An accepted value comes back absolute, still encoded as it was asked.
 */
export function safeRedirect(value: string | null | undefined, appUrl: string): string {
  const { origin } = new URL(appUrl)
  const home = `${origin}/`
  if (!value || value.length > MAX_REDIRECT_LENGTH || REWRITTEN_BY_THE_PARSER.test(value)) return home
  if (!value.startsWith('/') && !ABSOLUTE_HTTP.test(value)) return home
  const asked = parse(value, origin)
  if (!asked || asked.username || asked.password) return home

  let form = value
  for (let decodings = 0; ; decodings += 1) {
    const url = parse(form, origin)
    if (!url || url.origin !== origin || url.pathname.startsWith('//') || url.pathname.includes('\\')) return home
    let next: string
    try {
      next = decodeURIComponent(form)
    } catch {
      return home
    }
    if (next === form) return asked.href
    if (decodings === MAX_DECODINGS) return home
    form = next
  }
}
