import { createServerFn } from '@tanstack/react-start'
import { getRequestHeader } from '@tanstack/react-start/server'
import { ACTIVITY_SUBJECT_TYPES } from '@tc96/records/contract/query'
import { z } from 'zod'
import { type Settled, settleRead } from '../../core'
import { createApiClient, serverEnv } from '../../core/server'

// The activity trail's server function (ADR-0005 §5): it builds the api client with the request's cookie, and answers
// `Settled` so the problem's `status` survives the boundary. The barrel exports none of it.

const client = () => createApiClient(getRequestHeader('cookie'), serverEnv().API_URL)

const trailParams = z.object({ type: z.enum(ACTIVITY_SUBJECT_TYPES), id: z.number().int().positive() })

// A change's `from` and `to` are `unknown`, which the server-function serializer cannot prove serializable, though the
// api sends plain JSON. The answer crosses as `any`, and `activity-api.tsx` gives it the api's type back at the one
// place it leaves a server function.
const wire = <T>(settled: Settled<T>): Settled<any> => settled

/** The trail of a record the caller reads, newest first; `null` when the api says 404. */
export const listActivityFn = createServerFn({ method: 'GET' })
  .validator(trailParams)
  .handler(async ({ data }) =>
    wire(settleRead(await client().records({ type: data.type })({ id: data.id }).activity.get())),
  )
