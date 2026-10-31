import { createAuthClient } from 'better-auth/react'

/** The Better Auth client, pointed at the api: the web calls `/api/auth/*` cross-origin (ADR-0004). */
export const authClient = createAuthClient({ baseURL: import.meta.env.PUBLIC_API_URL })
