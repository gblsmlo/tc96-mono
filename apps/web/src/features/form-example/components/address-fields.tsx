import { Button } from '@tc96/ui/button'
import { Field, FieldError, FieldLabel } from '@tc96/ui/field'
import { Input } from '@tc96/ui/input'
import { PlusIcon, Trash2Icon } from 'lucide-react'
import type { FormExampleFormApi } from '../hooks/use-form-example-form'
import { fieldErrorMessage } from '../lib/field-error-message'
import { emptyFormExampleAddress, formExampleAddressSchema } from '../lib/form-example-schema'

type AddressFieldsProps = {
  form: FormExampleFormApi
}

/** The `addresses` array field: add and remove rows; each ZIP checks its slice of the schema as it changes. */
export function AddressFields({ form }: AddressFieldsProps) {
  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="mb-4 font-semibold text-sm">Addresses</legend>
      <form.Field mode="array" name="addresses">
        {(arrayField) => (
          <>
            {arrayField.state.value.length === 0 ? (
              <p className="text-muted-foreground text-sm">No addresses yet.</p>
            ) : null}
            {arrayField.state.value.map((_, index) => (
              // The fields are bound by index (`addresses[${index}]`), so the row is too, as TanStack Form documents.
              <AddressRow form={form} index={index} key={index} onRemove={() => arrayField.removeValue(index)} />
            ))}
            <div>
              <Button
                onClick={() => arrayField.pushValue({ ...emptyFormExampleAddress })}
                type="button"
                variant="outline"
              >
                <PlusIcon aria-hidden="true" />
                Add address
              </Button>
            </div>
          </>
        )}
      </form.Field>
    </fieldset>
  )
}

type AddressRowProps = {
  form: FormExampleFormApi
  index: number
  onRemove: () => void
}

function AddressRow({ form, index, onRemove }: AddressRowProps) {
  return (
    <div className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2">
      <form.Field name={`addresses[${index}].label`}>
        {(field) => (
          <Field name={field.name}>
            <FieldLabel>Label</FieldLabel>
            <Input
              onBlur={field.handleBlur}
              onChange={(event) => field.handleChange(event.target.value)}
              placeholder="Home"
              type="text"
              value={field.state.value}
            />
          </Field>
        )}
      </form.Field>

      <form.Field name={`addresses[${index}].street`}>
        {(field) => (
          <Field name={field.name}>
            <FieldLabel>Street</FieldLabel>
            <Input
              autoComplete="street-address"
              onBlur={field.handleBlur}
              onChange={(event) => field.handleChange(event.target.value)}
              type="text"
              value={field.state.value}
            />
          </Field>
        )}
      </form.Field>

      <form.Field name={`addresses[${index}].city`}>
        {(field) => (
          <Field name={field.name}>
            <FieldLabel>City</FieldLabel>
            <Input
              autoComplete="address-level2"
              onBlur={field.handleBlur}
              onChange={(event) => field.handleChange(event.target.value)}
              type="text"
              value={field.state.value}
            />
          </Field>
        )}
      </form.Field>

      <form.Field name={`addresses[${index}].zip`} validators={{ onChange: formExampleAddressSchema.shape.zip }}>
        {(field) => {
          const error = fieldErrorMessage(field.state.meta.errors)
          return (
            <Field invalid={error !== undefined} name={field.name}>
              <FieldLabel>ZIP</FieldLabel>
              <Input
                autoComplete="postal-code"
                inputMode="numeric"
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.target.value)}
                type="text"
                value={field.state.value}
              />
              {error ? <FieldError match>{error}</FieldError> : null}
            </Field>
          )
        }}
      </form.Field>

      <div className="sm:col-span-2">
        <Button onClick={onRemove} size="sm" type="button" variant="destructive-outline">
          <Trash2Icon aria-hidden="true" />
          Remove address {index + 1}
        </Button>
      </div>
    </div>
  )
}
