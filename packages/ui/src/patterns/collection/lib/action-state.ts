import type { CollectionActionState } from '../types/definition'

export function disabledFields(state: CollectionActionState | undefined): {
  readonly disabled?: true
  readonly disabledReason?: string
} {
  if (state === undefined) return {}
  return state.reason === undefined ? { disabled: true } : { disabled: true, disabledReason: state.reason }
}
