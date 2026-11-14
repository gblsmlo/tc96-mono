import { type AuthFormLabels, defaultAuthFormLabels } from './auth-form-labels'

/**
 * Internal (not in the barrel): `labels` over `defaultAuthFormLabels`. A key left out, or given as `undefined`, keeps
 * its default, so a partial never erases one.
 */
export function mergeAuthFormLabels(labels: Partial<AuthFormLabels> = {}): AuthFormLabels {
  const merged: AuthFormLabels = { ...defaultAuthFormLabels }
  for (const key of Object.keys(merged) as (keyof AuthFormLabels)[]) {
    const label = labels[key]
    if (label !== undefined) merged[key] = label
  }
  return merged
}
