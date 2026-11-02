import type { SavedViewResponse } from '@tc96/saved-views/contract'
import type { CreateSavedViewInput, ListSavedViewsQuery, RenameSavedViewInput } from '@tc96/saved-views/contract/query'
import { createContext, type ReactNode, useContext } from 'react'
import { unwrap } from '../../core'
import { createSavedViewFn, deleteSavedViewFn, listSavedViewsFn, renameSavedViewFn } from './saved-views-functions'

/** The collections a view can be saved on: the contract's own list. */
export type SavedViewCollection = ListSavedViewsQuery['collection']

/**
 * Everything the views picker asks of the server. A write throws an `ApiProblemError` carrying the api's problem. The
 * default is the server functions; a test hands in its own.
 */
export type SavedViewsApi = {
  list: (collection: SavedViewCollection) => Promise<SavedViewResponse[]>
  create: (input: CreateSavedViewInput) => Promise<SavedViewResponse>
  rename: (id: number, changes: RenameSavedViewInput) => Promise<SavedViewResponse>
  remove: (id: number) => Promise<void>
}

export const serverSavedViewsApi: SavedViewsApi = {
  list: async (collection) => unwrap(await listSavedViewsFn({ data: { collection } })),
  create: async (input) => unwrap(await createSavedViewFn({ data: input })),
  rename: async (id, changes) => unwrap(await renameSavedViewFn({ data: { id, changes } })),
  remove: async (id) => {
    unwrap(await deleteSavedViewFn({ data: { id } }))
  },
}

const SavedViewsApiContext = createContext<SavedViewsApi>(serverSavedViewsApi)

/** Gives the views picker below it another api than the server functions (a test's, a story's). */
export function SavedViewsApiProvider({ api, children }: { api: SavedViewsApi; children: ReactNode }) {
  return <SavedViewsApiContext.Provider value={api}>{children}</SavedViewsApiContext.Provider>
}

export const useSavedViewsApi = () => useContext(SavedViewsApiContext)
