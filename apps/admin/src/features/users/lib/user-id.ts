/** The user id of a URL segment, or `null` when it is not a positive integer: that user is not found, without a call. */
export function parseUserId(segment: string) {
  const id = Number(segment)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}
