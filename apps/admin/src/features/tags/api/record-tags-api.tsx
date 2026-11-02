import { TAGGABLE_RECORD_TYPES } from '@tc96/records/contract/query'
import type { TagResponse } from '@tc96/tags/contract'
import { createContext, type ReactNode, useContext } from 'react'
import { ApiProblemError, unwrap } from '../../core'
import type { RecordTagsTarget } from '../lib/target'
import { getRecordTagsFn, setRecordTagsFn } from './record-tags-functions'
import { listTagsFn } from './tags-functions'

/**
 * What the tags picker asks of the server: the workspace's catalog, a record's own tags (`null` for a record the api
 * hides) and the write that sets the whole set. A write throws an `ApiProblemError` carrying the api's problem. The
 * default is the server functions; a test hands in its own.
 */
export type RecordTagsApi = {
  catalog: () => Promise<TagResponse[]>
  current: (target: RecordTagsTarget) => Promise<TagResponse[] | null>
  set: (target: RecordTagsTarget, tagIds: number[]) => Promise<TagResponse[]>
}

const taggable = (type: string): type is (typeof TAGGABLE_RECORD_TYPES)[number] =>
  (TAGGABLE_RECORD_TYPES as readonly string[]).includes(type)

// A type that takes no tag (a note, a document) is the api's 422, never a request.
const refuseUntaggable = () => new ApiProblemError({ type: 'about:blank', title: 'Invalid request', status: 422 })

export const serverRecordTagsApi: RecordTagsApi = {
  catalog: async () => unwrap(await listTagsFn()),
  current: async ({ type, id }) => {
    if (!taggable(type)) throw refuseUntaggable()
    return unwrap(await getRecordTagsFn({ data: { type, id } }))
  },
  set: async ({ type, id }, tagIds) => {
    if (!taggable(type)) throw refuseUntaggable()
    return unwrap(await setRecordTagsFn({ data: { record: { type, id }, tags: { tagIds } } }))
  },
}

const RecordTagsApiContext = createContext<RecordTagsApi>(serverRecordTagsApi)

/** Gives the tags picker below it another api than the server functions (a test's, a story's). */
export function RecordTagsApiProvider({ api, children }: { api: RecordTagsApi; children: ReactNode }) {
  return <RecordTagsApiContext.Provider value={api}>{children}</RecordTagsApiContext.Provider>
}

export const useRecordTagsApi = () => useContext(RecordTagsApiContext)
