import { useEffect, useRef, useState } from 'react'

interface UseDelayedBusyOptions {
  delayMs?: number
  minDurationMs?: number
}

export function useDelayedBusy(busy: boolean, { delayMs = 300, minDurationMs = 300 }: UseDelayedBusyOptions = {}) {
  const [shown, setShown] = useState(false)
  const shownAtRef = useRef(0)

  useEffect(() => {
    if (busy === shown) return

    if (busy) {
      const timer = setTimeout(() => {
        shownAtRef.current = Date.now()
        setShown(true)
      }, delayMs)
      return () => clearTimeout(timer)
    }

    const remaining = minDurationMs - (Date.now() - shownAtRef.current)
    const timer = setTimeout(() => setShown(false), Math.max(0, remaining))
    return () => clearTimeout(timer)
  }, [busy, delayMs, minDurationMs, shown])

  return shown
}
