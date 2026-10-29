import type { SignupFormValues } from '../types'

type SuccessPanelProps = {
  values: SignupFormValues
  onReset: () => void
}

export function SuccessPanel({ values, onReset }: SuccessPanelProps) {
  return (
    <div role="status">
      <h2>Account created</h2>
      <dl>
        <dt>Name</dt>
        <dd>{values.name}</dd>
        <dt>Email</dt>
        <dd>{values.email}</dd>
        <dt>Theme</dt>
        <dd>{values.preferences.theme}</dd>
        <dt>Notifications</dt>
        <dd>
          {[values.preferences.notifications.email && 'email', values.preferences.notifications.sms && 'sms']
            .filter(Boolean)
            .join(', ') || 'none'}
        </dd>
        <dt>Addresses</dt>
        <dd>
          {values.addresses.length === 0 ? (
            'none'
          ) : (
            <ul>
              {values.addresses.map((address, index) => (
                <li key={index}>
                  {address.label || `Address ${index + 1}`}: {address.street}, {address.city} {address.zip}
                </li>
              ))}
            </ul>
          )}
        </dd>
      </dl>
      <button type="button" onClick={onReset}>
        Sign up another account
      </button>
    </div>
  )
}
