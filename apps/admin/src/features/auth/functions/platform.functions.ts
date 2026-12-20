import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { banUser, listPlatformUsers, unbanUser } from './platform.server'

const user = z.strictObject({ userId: z.string().regex(/^\d+$/) })

export const listPlatformUsersFn = createServerFn({ method: 'GET' }).handler(async () => listPlatformUsers())

export const banUserFn = createServerFn({ method: 'POST' })
  .validator(user)
  .handler(async ({ data }) => banUser(data.userId))

export const unbanUserFn = createServerFn({ method: 'POST' })
  .validator(user)
  .handler(async ({ data }) => unbanUser(data.userId))
