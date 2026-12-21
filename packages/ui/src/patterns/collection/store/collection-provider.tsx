import { createContext, type ReactNode, useCallback, useContext, useMemo, useRef, useState } from 'react'

import type {
  CollectionPreferences,
  CollectionPreferencesChangeDetails,
  CollectionPreferencesChangeReason,
  CollectionRecords,
} from '../types/collection'
import { CollectionBusyProvider } from './collection-busy'
import { CollectionLoadingLabelContext } from './collection-loading-label'

function haveSamePreferences(
  left: CollectionPreferences | undefined,
  right: CollectionPreferences | undefined,
): boolean {
  return left?.groupBy === right?.groupBy && left?.layout === right?.layout
}

export interface CollectionProviderProps<TRecord> {
  /** Content, or a function that receives the collection and the preferences. */
  children: ReactNode | ((context: CollectionProviderValue<TRecord>) => ReactNode)
  /** The prepared records, grouping options and key and label getters. */
  collection: CollectionRecords<TRecord>
  /** Initial layout and grouping when the preferences are uncontrolled. */
  defaultPreferences?: Partial<CollectionPreferences>
  /** Called with the next preferences and the reason for the change. */
  onPreferencesChange?: (preferences: CollectionPreferences, details: CollectionPreferencesChangeDetails) => void
  /** Layout and grouping in controlled mode; the provider then only reports changes. */
  preferences?: CollectionPreferences
}

export interface CollectionProviderValue<TRecord> {
  collection: CollectionRecords<TRecord>
  preferences: CollectionPreferences
  setPreferences: (
    preferences: CollectionPreferences | ((preferences: CollectionPreferences) => CollectionPreferences),
    reason: CollectionPreferencesChangeReason,
  ) => void
}

export interface CollectionPreferencesContextValue {
  preferences: CollectionPreferences
  setPreferences: CollectionProviderValue<unknown>['setPreferences']
}

const CollectionPreferencesContext = createContext<CollectionPreferencesContextValue | null>(null)

/** Holds the active layout and grouping of one collection. It does not fetch, filter or sort. */
export function CollectionProvider<TRecord>({
  children,
  collection,
  defaultPreferences: defaultPreferencesProp,
  onPreferencesChange,
  preferences: controlledPreferences,
}: CollectionProviderProps<TRecord>) {
  const [uncontrolledPreferences, setUncontrolledPreferences] = useState<CollectionPreferences>(
    // Sem dimensão declarada por defaultPreferencesProp, agrupa pela primeira que a
    // coleção anunciar — o pacote não tem vocabulário próprio para escolher uma.
    () => ({
      groupBy: collection.groupings[0]?.id ?? null,
      layout: 'kanban',
      ...defaultPreferencesProp,
    }),
  )
  const preferences = controlledPreferences ?? uncontrolledPreferences
  const latestPreferencesRef = useRef(preferences)
  const controlledSnapshotRef = useRef(controlledPreferences)
  const wasControlledRef = useRef(controlledPreferences !== undefined)

  if (!controlledPreferences) {
    latestPreferencesRef.current = preferences
    wasControlledRef.current = false
  } else if (!wasControlledRef.current || !haveSamePreferences(controlledSnapshotRef.current, controlledPreferences)) {
    latestPreferencesRef.current = controlledPreferences
    controlledSnapshotRef.current = controlledPreferences
    wasControlledRef.current = true
  }
  const setPreferences = useCallback(
    (
      update: CollectionPreferences | ((preferences: CollectionPreferences) => CollectionPreferences),
      reason: CollectionPreferencesChangeReason,
    ) => {
      const nextPreferences = typeof update === 'function' ? update(latestPreferencesRef.current) : update
      latestPreferencesRef.current = nextPreferences
      if (!controlledPreferences) setUncontrolledPreferences(nextPreferences)
      onPreferencesChange?.(nextPreferences, { reason })
    },
    [controlledPreferences, onPreferencesChange],
  )
  const value = useMemo<CollectionProviderValue<TRecord>>(
    () => ({ collection, preferences, setPreferences }),
    [collection, preferences, setPreferences],
  )
  const preferencesValue = useMemo<CollectionPreferencesContextValue>(
    () => ({ preferences, setPreferences }),
    [preferences, setPreferences],
  )

  return (
    <CollectionPreferencesContext.Provider value={preferencesValue}>
      <CollectionLoadingLabelContext.Provider value={collection.loadingLabel}>
        <CollectionBusyProvider>{typeof children === 'function' ? children(value) : children}</CollectionBusyProvider>
      </CollectionLoadingLabelContext.Provider>
    </CollectionPreferencesContext.Provider>
  )
}

/** Reads and updates the preferences of the nearest `CollectionProvider`. Throws outside one. */
export function useCollectionPreferences(): CollectionPreferencesContextValue {
  const context = useContext(CollectionPreferencesContext)

  if (!context) {
    throw new Error('useCollectionPreferences must be used within CollectionProvider')
  }

  return context
}
