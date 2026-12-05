import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { getUser } from '../api/get-user'

export const getUserFn = createServerFn({ method: 'GET' })
  .validator(z.object({ id: z.number().int().positive() }))
  .handler(async ({ data }) => getUser(data.id))
