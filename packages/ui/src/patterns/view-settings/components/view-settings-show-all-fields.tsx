'use client'

import { EyeIcon } from '@phosphor-icons/react'
import { MenuItem } from '@tc96/ui/menu'
import type { ReactElement } from 'react'

export interface ViewSettingsShowAllFieldsProps {
  /** Number of hidden fields. */
  hiddenCount: number
  /** Text of the item. */
  label?: string
  /** Called when the item is pressed. */
  onShowAll: () => void
}

/** Item that makes every hidden field visible again. */
export function ViewSettingsShowAllFields({
  hiddenCount,
  label = 'Mostrar todos os campos',
  onShowAll,
}: Readonly<ViewSettingsShowAllFieldsProps>): ReactElement {
  return (
    <MenuItem className="mt-1" closeOnClick={false} disabled={hiddenCount <= 0} onClick={onShowAll}>
      <EyeIcon aria-hidden="true" />
      {label}
    </MenuItem>
  )
}
