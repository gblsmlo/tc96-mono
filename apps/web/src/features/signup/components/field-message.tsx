type FieldMessageProps = {
  id: string
  error?: string
  pending?: boolean
  pendingLabel?: string
}

export function FieldMessage({ id, error, pending = false, pendingLabel = 'Checking…' }: FieldMessageProps) {
  if (pending) {
    return (
      <p id={id} className="field-message field-message--pending" aria-live="polite">
        {pendingLabel}
      </p>
    )
  }

  if (error) {
    return (
      <p id={id} className="field-message field-message--error" role="alert">
        {error}
      </p>
    )
  }

  return <p id={id} className="field-message" aria-live="polite" />
}
