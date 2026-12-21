import { createContext, useContext } from 'react'

export const CollectionLoadingLabelContext = createContext<string | undefined>(undefined)

/** The `loadingLabel` of the nearest collection's definition, `undefined` when it declares none. */
export function useCollectionLoadingLabel(): string | undefined {
  return useContext(CollectionLoadingLabelContext)
}
