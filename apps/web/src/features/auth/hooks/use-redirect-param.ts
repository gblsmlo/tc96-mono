import { useSyncExternalStore } from 'react'

const subscribe = () => () => {}
const read = () => new URLSearchParams(window.location.search).get('redirect')

/** The page's `?redirect=` value: `null` on the server and during hydration, then read from the address. */
export function useRedirectParam(): string | null {
  return useSyncExternalStore(subscribe, read, () => null)
}
