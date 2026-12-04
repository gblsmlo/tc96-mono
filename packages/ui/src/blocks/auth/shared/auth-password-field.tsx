'use client'

import { EyeIcon, EyeSlashIcon } from '@phosphor-icons/react'
import { Button } from '@tc96/ui/button'
import { Field, FieldError, FieldLabel } from '@tc96/ui/field'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@tc96/ui/input-group'
import { type ReactElement, type ReactNode, useState } from 'react'

export interface AuthPasswordFieldProps {
  /** Autocomplete hint for password managers. */
  autoComplete: 'current-password' | 'new-password'
  /** Content rendered inside the component. */
  children?: ReactNode
  /** Accessible label of the button that hides the password. */
  hideLabel: string
  /** Label of the field. */
  label: string
  /** Element beside the label, such as a link to recover the password. */
  labelAction?: ReactNode
  /** Minimum length the browser enforces. */
  minLength?: number
  /**
   * Name of the form field, which is also the key of its value and of its
   * `fieldErrors` entry.
   */
  name: string
  /** Called with the current value on every change. */
  onValueChange?: (value: string) => void
  /** Marks the field required for the browser. */
  required?: boolean
  /** Accessible label of the button that reveals the password. */
  showLabel: string
}

/**
 * Password Field with a show and hide toggle, an optional action beside the
 * label (a recover link) and optional children under the input. Composed of
 * Field, InputGroup and Button.
 */
export function AuthPasswordField({
  autoComplete,
  children,
  hideLabel,
  label,
  labelAction,
  minLength,
  name,
  onValueChange,
  required = true,
  showLabel,
}: Readonly<AuthPasswordFieldProps>): ReactElement {
  const [visible, setVisible] = useState(false)
  const toggleLabel = visible ? hideLabel : showLabel
  return (
    <Field name={name}>
      {labelAction ? (
        <div className="flex w-full items-center justify-between gap-2">
          <FieldLabel>{label}</FieldLabel>
          {labelAction}
        </div>
      ) : (
        <FieldLabel>{label}</FieldLabel>
      )}
      <InputGroup>
        <InputGroupInput
          autoComplete={autoComplete}
          minLength={minLength}
          onValueChange={onValueChange}
          required={required}
          type={visible ? 'text' : 'password'}
        />
        <InputGroupAddon align="inline-end">
          <Button
            aria-label={toggleLabel}
            onClick={() => setVisible((current) => !current)}
            size="sm"
            title={toggleLabel}
            type="button"
            variant="ghost"
          >
            {visible ? <EyeSlashIcon aria-hidden /> : <EyeIcon aria-hidden />}
          </Button>
        </InputGroupAddon>
      </InputGroup>
      <FieldError />
      {children}
    </Field>
  )
}
