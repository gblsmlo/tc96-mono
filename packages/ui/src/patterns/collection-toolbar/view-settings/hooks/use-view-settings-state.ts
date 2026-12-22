'use client'

import { useState } from 'react'
import {
  type AnyViewSettingsSchema,
  defaultViewSettingsValue,
  restoreViewSettings,
  type ViewSettingsSnapshot,
  type ViewSettingsValue,
} from '../lib/view-settings-schema'

export interface ViewSettingsState<S extends AnyViewSettingsSchema> {
  /** Called by the menu with the whole next value. */
  onValueChange: (next: ViewSettingsValue<S>) => void
  /** The current value. */
  value: ViewSettingsValue<S>
}

function isSnapshot(initial: object): initial is ViewSettingsSnapshot {
  return (
    'version' in initial &&
    typeof initial.version === 'number' &&
    'value' in initial &&
    typeof initial.value === 'object'
  )
}

/**
 * Keeps the value of a `ViewSettingsMenu` in React state, so it spreads
 * straight into the menu. `initial` goes on top of the schema defaults; a
 * stored snapshot is read with `restoreViewSettings`.
 */
export function useViewSettingsState<S extends AnyViewSettingsSchema>(
  schema: S,
  initial?: Partial<ViewSettingsValue<S>> | ViewSettingsSnapshot,
): ViewSettingsState<S> {
  const [value, setValue] = useState<ViewSettingsValue<S>>(() => {
    if (initial && isSnapshot(initial)) {
      return restoreViewSettings(schema, initial)
    }
    return { ...defaultViewSettingsValue(schema), ...initial }
  })
  return { onValueChange: setValue, value }
}
