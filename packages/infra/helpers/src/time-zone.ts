export const DEFAULT_TIME_ZONE = 'America/Sao_Paulo'

/** Whether the name is an IANA zone this runtime knows. */
export const isTimeZone = (name: string) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: name })
    return true
  } catch {
    return false
  }
}
