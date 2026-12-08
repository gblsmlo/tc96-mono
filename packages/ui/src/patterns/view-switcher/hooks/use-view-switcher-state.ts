'use client'

import { useState } from 'react'
import {
  type AnyViewSwitcherSchema,
  defaultViewSwitcherValue,
  type ViewIdOf,
  type ViewSwitcherValue,
} from '../lib/view-switcher-schema'

export interface ViewSwitcherState<S extends AnyViewSwitcherSchema> {
  onValueChange: (next: ViewIdOf<S>) => void
  value: ViewSwitcherValue<S>
}

/**
 * Keeps the selection of a `ViewSwitcher` in React state, so it spreads
 * straight into the switcher. Without `initial`, it starts at
 * `defaultViewSwitcherValue`.
 */
export function useViewSwitcherState<S extends AnyViewSwitcherSchema>(
  schema: S,
  initial?: ViewSwitcherValue<S>,
): ViewSwitcherState<S> {
  const [value, setValue] = useState<ViewSwitcherValue<S>>(() =>
    initial === undefined ? defaultViewSwitcherValue(schema) : initial,
  )
  return { onValueChange: setValue, value }
}
