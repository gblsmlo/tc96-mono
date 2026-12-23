import { expoClient } from '@better-auth/expo/client'
import { createAuthClient } from 'better-auth/react'
import * as SecureStore from 'expo-secure-store'
import { APP_SCHEME } from '../../../config/constants'
import { env } from '../../../config/env'

/** Better Auth on the device: the session cookie lives in the system's secure store and survives closing the app. */
export const authClient = createAuthClient({
  baseURL: env.EXPO_PUBLIC_API_URL,
  plugins: [expoClient({ scheme: APP_SCHEME, storagePrefix: APP_SCHEME, storage: SecureStore })],
})
