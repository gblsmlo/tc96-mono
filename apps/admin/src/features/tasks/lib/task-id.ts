/** The task id of a URL segment, or `null` when it is not a positive integer: that task is not found, without a call. */
export function parseTaskId(segment: string) {
  const id = Number(segment)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}
