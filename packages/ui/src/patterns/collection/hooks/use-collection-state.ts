'use client'

import { useRef, useState } from 'react'
import { initialCollectionState } from '../lib/initial-collection-state'
import { nextCollectionState } from '../lib/next-collection-state'
import type { CollectionDefinition } from '../types/definition'
import type { CollectionChangeOf, CollectionStateOf } from '../types/state'

export interface UseCollectionStateOptions<D extends CollectionDefinition> {
  definition: D
  state?: CollectionStateOf<D>
  defaultState?: Partial<CollectionStateOf<D>>
  onStateChange?: (next: CollectionStateOf<D>, change: CollectionChangeOf<D>) => void
}

export interface UseCollectionStateReturn<D extends CollectionDefinition> {
  state: CollectionStateOf<D>
  apply: (change: CollectionChangeOf<D>) => CollectionStateOf<D>
}

export function useCollectionState<const D extends CollectionDefinition>(
  options: UseCollectionStateOptions<D>,
): UseCollectionStateReturn<D> {
  const { definition, defaultState, onStateChange, state: controlled } = options
  const [stored, setStored] = useState<CollectionStateOf<D>>(() => ({
    ...initialCollectionState(definition),
    ...defaultState,
  }))
  const current = controlled ?? stored
  const latest = useRef(current)
  latest.current = current

  const apply = (change: CollectionChangeOf<D>) => {
    const previous = latest.current
    const next = nextCollectionState(definition, previous, change)
    if (next === previous) return previous
    if (controlled === undefined) {
      latest.current = next
      setStored(next)
    }
    onStateChange?.(next, change)
    return next
  }

  return { state: current, apply }
}
