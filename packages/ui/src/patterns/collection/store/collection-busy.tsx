import { createContext, type ReactNode, useContext, useMemo, useState } from 'react'

interface CollectionBusyReporter {
  setCodePending: (pending: boolean) => void
  setLoading: (loading: boolean) => void
}

const CollectionBusyContext = createContext(false)
const CollectionBusyReporterContext = createContext<CollectionBusyReporter | null>(null)

/** Tracks whether the layout of a collection has its rows on screen. */
export function CollectionBusyProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [codePending, setCodePending] = useState(false)
  const [loading, setLoading] = useState(false)
  const reporter = useMemo(() => ({ setCodePending, setLoading }), [])

  return (
    <CollectionBusyReporterContext.Provider value={reporter}>
      <CollectionBusyContext.Provider value={codePending || loading}>{children}</CollectionBusyContext.Provider>
    </CollectionBusyReporterContext.Provider>
  )
}

/** Whether the nearest collection has no settled rows yet: its layout code is still loading, or it is loading or reloading its records. `false` outside a `CollectionProvider`. A footer reads it to stay disabled until the rows are on screen. */
export function useCollectionBusy(): boolean {
  return useContext(CollectionBusyContext)
}

export function useCollectionBusyReporter(): CollectionBusyReporter | null {
  return useContext(CollectionBusyReporterContext)
}
