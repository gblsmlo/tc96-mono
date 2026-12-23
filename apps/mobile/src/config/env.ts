import { parseMobileEnv } from './parse-env'

/**
 * The only read of `process.env` in the app. Expo replaces the whole expression `process.env.EXPO_PUBLIC_API_URL` when
 * it bundles: written with brackets or destructured, it would stay undefined on the device.
 */
export const env = parseMobileEnv({ EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL })
