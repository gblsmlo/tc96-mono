import type { ActivityEventResponse } from '@tc96/activity/contract'
import { ACTIVITY_SUBJECT_TYPES } from '@tc96/records/contract/query'
import { createContext, type ReactNode, useContext } from 'react'
import { ApiProblemError, unwrap } from '../../core'
import type { ActivityTarget } from '../lib/target'
import { listActivityFn } from './activity-functions'

/** What the trail asks of the server: a read that answers `null` for a record the api hides (404). */
export type ActivityApi = {
  list: (target: ActivityTarget) => Promise<ActivityEventResponse[] | null>
}

const isSubject = (type: string): type is (typeof ACTIVITY_SUBJECT_TYPES)[number] =>
  (ACTIVITY_SUBJECT_TYPES as readonly string[]).includes(type)

export const serverActivityApi: ActivityApi = {
  list: async ({ type, id }) => {
    // A type that keeps no trail (a document) is the api's 422, never a request.
    if (!isSubject(type)) throw new ApiProblemError({ type: 'about:blank', title: 'Invalid request', status: 422 })
    return unwrap(await listActivityFn({ data: { type, id } })) as ActivityEventResponse[] | null
  },
}

const ActivityApiContext = createContext<ActivityApi>(serverActivityApi)

/** Gives the trail below it another api than the server function (a test's, a story's). */
export function ActivityApiProvider({ api, children }: { api: ActivityApi; children: ReactNode }) {
  return <ActivityApiContext.Provider value={api}>{children}</ActivityApiContext.Provider>
}

export const useActivityApi = () => useContext(ActivityApiContext)
