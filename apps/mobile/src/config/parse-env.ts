import { z } from 'zod'

const mobileEnv = z.object({ EXPO_PUBLIC_API_URL: z.url({ protocol: /^https?$/ }) })

/** The mobile app's env: a missing or malformed value throws an `Error` naming the variable. */
export const parseMobileEnv = (source: Record<string, string | undefined>) => {
  const result = mobileEnv.safeParse(source)
  if (!result.success) throw new Error(`Invalid environment: ${z.prettifyError(result.error)}`)
  return result.data
}
