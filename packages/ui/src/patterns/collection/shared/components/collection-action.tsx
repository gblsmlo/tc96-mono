'use client'

import { Button } from '@tc96/ui/button'
import { ToolbarButton } from '@tc96/ui/toolbar'
import type { ReactElement } from 'react'

export interface ActionProps {
  /** Extra classes for the button. */
  className?: string
  /** Disables the action. */
  disabled?: boolean
  /** Text of the button. Defaults to `Adicionar`. */
  label?: string
  /** Called when the button is pressed. */
  onClick: () => void
}

/** Primary action of the collection toolbar, such as creating a record. */
export function Action({
  className,
  disabled = false,
  label = 'Adicionar',
  onClick,
}: Readonly<ActionProps>): ReactElement {
  return (
    <ToolbarButton
      disabled={disabled}
      onClick={onClick}
      render={<Button className={className} disabled={disabled} type="button" variant="default" />}
    >
      {label}
    </ToolbarButton>
  )
}
