import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { createApiClient } from './api-client'

/**
 * One user, read from the api: the user, or `null` when the api answers 404, which the route
 * turns into its not-found screen. Any other failure is thrown, for the route's error screen.
 */
export const getUserFn = createServerFn({ method: 'GET' })
  .validator(z.object({ id: z.number().int().positive() }))
  .handler(async ({ data }) => {
    const { data: user, error } = await createApiClient().users({ id: data.id }).get()
    if (error?.status === 404) return null
    if (error) throw error
    return user
  })
