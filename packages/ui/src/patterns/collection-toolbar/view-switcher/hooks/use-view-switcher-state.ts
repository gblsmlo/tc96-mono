'use client'

import { useState } from 'react'
import {
  type AnyViewSwitcherSchema,
  defaultViewSwitcherValue,
  restoreViewSwitcherValue,
  type ViewIdOf,
  type ViewSwitcherRuntimeViews,
  type ViewSwitcherValue,
} from '../lib/view-switcher-schema'

export interface ViewSwitcherState<S extends AnyViewSwitcherSchema> {
  onValueChange: (next: ViewIdOf<S>) => void
  value: ViewSwitcherValue<S>
}

/**
 * Keeps the selection of a `ViewSwitcher` in React state, so it spreads
 * straight into the switcher. Without `initial`, it starts at
 * `defaultViewSwitcherValue`; with it, a stored id is read with
 * `restoreViewSwitcherValue`, so an id no longer listed gives the default.
 * @param views The runtime views; pass them when `initial` is a runtime view, or it is dropped.
 */
export function useViewSwitcherState<S extends AnyViewSwitcherSchema>(
  schema: S,
  initial?: unknown,
  views?: ViewSwitcherRuntimeViews<S>,
): ViewSwitcherState<S> {
  const [value, setValue] = useState<ViewSwitcherValue<S>>(() =>
    initial === undefined ? defaultViewSwitcherValue(schema) : restoreViewSwitcherValue(schema, initial, views),
  )
  return { onValueChange: setValue, value }
}
