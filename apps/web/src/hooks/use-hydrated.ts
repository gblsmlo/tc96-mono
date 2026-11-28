import { useEffect, useState } from 'react'

/**
 * `false` in the build's HTML and the first render in the browser, `true` once React has hydrated the island. A page
 * holds its form until then: the build's `<form>` has no `method`, so a submit before hydration (Enter in the field)
 * would be a native `GET` that puts what was typed in the URL.
 */
export function useHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false)
  useEffect(() => {
    setHydrated(true)
  }, [])
  return hydrated
}
