import type { RecordLinkResponse } from '@tc96/links/contract'
import type { CreateRecordLinkInput } from '@tc96/links/contract/query'
import { createContext, type ReactNode, useContext } from 'react'
import { unwrap } from '../../core'
import { isLinkableType, type LinkCandidate, type LinkTarget } from '../lib/target'
import {
  createRecordLinkFn,
  listLinkCandidatesFn,
  listRecordLinksFn,
  removeRecordLinkFn,
} from './record-links-functions'

/**
 * Everything the links group asks of the server. A read answers `null` for a record the api hides (404); a write
 * throws an `ApiProblemError` carrying the api's problem. The default is the server functions; a test hands in its own.
 */
export type RecordLinksApi = {
  list: (target: LinkTarget) => Promise<RecordLinkResponse[] | null>
  create: (input: CreateRecordLinkInput) => Promise<RecordLinkResponse>
  remove: (id: number) => Promise<void>
  candidates: (type: LinkTarget['type'], search: string) => Promise<LinkCandidate[]>
}

export const serverRecordLinksApi: RecordLinksApi = {
  list: async (target) => unwrap(await listRecordLinksFn({ data: target })) as RecordLinkResponse[] | null,
  create: async (input) => unwrap(await createRecordLinkFn({ data: input })) as RecordLinkResponse,
  remove: async (id) => {
    unwrap(await removeRecordLinkFn({ data: { id } }))
  },
  candidates: async (type, search) => {
    if (!isLinkableType(type)) return []
    return unwrap(await listLinkCandidatesFn({ data: { type, search } }))
  },
}

const RecordLinksApiContext = createContext<RecordLinksApi>(serverRecordLinksApi)

/** Gives the links group below it another api than the server functions (a test's, a story's). */
export function RecordLinksApiProvider({ api, children }: { api: RecordLinksApi; children: ReactNode }) {
  return <RecordLinksApiContext.Provider value={api}>{children}</RecordLinksApiContext.Provider>
}

export const useRecordLinksApi = () => useContext(RecordLinksApiContext)
