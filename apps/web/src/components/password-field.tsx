import { Button } from '@tc96/ui/button'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@tc96/ui/input-group'
import { EyeIcon, EyeOffIcon } from 'lucide-react'
import { type ComponentProps, useId, useState } from 'react'

type InputGroupInputProps = ComponentProps<typeof InputGroupInput>

export interface PasswordFieldProps extends Omit<InputGroupInputProps, 'type'> {
  toggleLabel?: string
}

export function PasswordField({ toggleLabel = 'senha', ...props }: Readonly<PasswordFieldProps>) {
  const [visible, setVisible] = useState(false)
  const generatedId = useId()
  const inputId = props.id ?? generatedId

  // The addon must follow the input in the DOM to keep the group's focus behavior (Coss invariant).
  return (
    <InputGroup>
      <InputGroupInput {...props} id={inputId} type={visible ? 'text' : 'password'} />
      <InputGroupAddon align="inline-end">
        <Button
          aria-controls={inputId}
          aria-label={visible ? `Ocultar ${toggleLabel}` : `Mostrar ${toggleLabel}`}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
          size="icon-sm"
          type="button"
          variant="ghost"
        >
          {visible ? <EyeOffIcon aria-hidden="true" /> : <EyeIcon aria-hidden="true" />}
        </Button>
      </InputGroupAddon>
    </InputGroup>
  )
}
