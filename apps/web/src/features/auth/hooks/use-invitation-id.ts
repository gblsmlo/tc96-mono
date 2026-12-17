import { useEffect, useState } from 'react'
import { readInvitationId } from '../lib/invitation-links'

/**
 * The invitation id in query parameter `name` (`readInvitationId` of `window.location.search`): `undefined` until it
 * has been read, then the id or `null`. The page renders at build time too, with no URL, so it is read in an effect,
 * after hydration, and the first render is the same with and without one.
 */
export function useInvitationId(name: string): string | null | undefined {
  const [id, setId] = useState<string | null>()
  useEffect(() => {
    setId(readInvitationId(window.location.search, name))
  }, [name])
  return id
}
