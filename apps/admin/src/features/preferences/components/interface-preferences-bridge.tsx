import { useEffect } from 'react'
import {
  applyInterfacePreferences,
  getInterfacePreferences,
  refreshInterfacePreferencesFromStorage,
} from '../interface-preferences'

/**
 * Keeps `<html>` in step with the stored preferences. The effect synchronizes with two external systems: the
 * browser's color-scheme media query (theme `system`) and the `storage` event of other tabs.
 */
export function InterfacePreferencesBridge(): null {
  useEffect(() => {
    refreshInterfacePreferencesFromStorage()

    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onMediaChange = () => applyInterfacePreferences(document.documentElement, getInterfacePreferences())
    media.addEventListener('change', onMediaChange)
    window.addEventListener('storage', refreshInterfacePreferencesFromStorage)

    return () => {
      media.removeEventListener('change', onMediaChange)
      window.removeEventListener('storage', refreshInterfacePreferencesFromStorage)
    }
  }, [])

  return null
}
