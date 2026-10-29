type FieldMessageProps = {
  id: string
  error?: string
}

export function FieldMessage({ id, error }: FieldMessageProps) {
  if (error) {
    return (
      <p id={id} className="field-message field-message--error" role="alert">
        {error}
      </p>
    )
  }

  return <p id={id} className="field-message" aria-live="polite" />
}
