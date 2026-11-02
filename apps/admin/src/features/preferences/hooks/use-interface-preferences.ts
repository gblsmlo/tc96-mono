import { useSyncExternalStore } from 'react'
import {
  getInterfacePreferences,
  getServerInterfacePreferences,
  type InterfacePreferences,
  setInterfacePreferences,
  subscribeInterfacePreferences,
} from '../interface-preferences'

/** The device's interface preferences and the setter that applies and persists them. */
export function useInterfacePreferences(): {
  preferences: InterfacePreferences
  setPreferences: (patch: Partial<InterfacePreferences>) => void
} {
  const preferences = useSyncExternalStore(
    subscribeInterfacePreferences,
    getInterfacePreferences,
    getServerInterfacePreferences,
  )
  return { preferences, setPreferences: setInterfacePreferences }
}
