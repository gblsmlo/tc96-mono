'use client'

import { Switch } from '@tc96/ui/switch'

export interface TogglePropertyProps {
  value: boolean
  ariaLabel?: string
  disabled?: boolean
  onValueChange?: (value: boolean) => void
}

/** A yes or no value on the COSS `Switch`; without `onValueChange` it is read-only. */
export function ToggleProperty({ ariaLabel, disabled = false, onValueChange, value }: Readonly<TogglePropertyProps>) {
  return (
    <Switch
      aria-label={ariaLabel}
      checked={value}
      disabled={disabled || !onValueChange}
      onCheckedChange={(checked) => onValueChange?.(checked)}
    />
  )
}
