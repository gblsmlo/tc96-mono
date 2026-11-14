import { Button } from '@tc96/ui/button'
import { Card, CardDescription, CardFooter, CardHeader, CardPanel, CardTitle } from '@tc96/ui/card'
import type { FormExampleValues } from '../lib/form-example-schema'

type SuccessPanelProps = {
  values: FormExampleValues
  onReset: () => void
}

/** What the form submitted, as the schema parsed it. */
export function SuccessPanel({ values, onReset }: SuccessPanelProps) {
  const { notifications } = values.preferences
  const channels = [notifications.email && 'email', notifications.sms && 'SMS'].filter(Boolean).join(', ')

  return (
    <Card role="status">
      <CardHeader>
        <CardTitle>Form submitted</CardTitle>
        <CardDescription>Nothing was sent anywhere: this is what the schema parsed.</CardDescription>
      </CardHeader>
      <CardPanel>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-muted-foreground">Name</dt>
          <dd>{values.name}</dd>
          <dt className="text-muted-foreground">Email</dt>
          <dd>{values.email}</dd>
          <dt className="text-muted-foreground">Theme</dt>
          <dd>{values.preferences.theme}</dd>
          <dt className="text-muted-foreground">Notifications</dt>
          <dd>{channels || 'none'}</dd>
          <dt className="text-muted-foreground">Addresses</dt>
          <dd>
            {values.addresses.length === 0 ? (
              'none'
            ) : (
              <ul className="flex flex-col gap-1">
                {/* A static, read-only list: the position is the identity. */}
                {values.addresses.map((address, index) => (
                  <li key={index}>
                    {address.label || `Address ${index + 1}`}: {address.street}, {address.city} {address.zip}
                  </li>
                ))}
              </ul>
            )}
          </dd>
        </dl>
      </CardPanel>
      <CardFooter>
        <Button onClick={onReset} type="button" variant="outline">
          Fill it again
        </Button>
      </CardFooter>
    </Card>
  )
}
