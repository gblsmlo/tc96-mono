import { Button } from '@tc96/ui/button'
import { Field, FieldError, FieldLabel } from '@tc96/ui/field'
import { Input } from '@tc96/ui/input'
import { PlusIcon, Trash2Icon } from 'lucide-react'
import { useRef } from 'react'
import { flushSync } from 'react-dom'
import type { FormExampleFormApi } from '../hooks/use-form-example-form'
import { focusTargetAfterRemove } from '../lib/address-focus'
import { fieldErrorMessage } from '../lib/field-error-message'
import { zipFieldValidators } from '../lib/form-example-field-validators'
import { emptyFormExampleAddress } from '../lib/form-example-schema'

type AddressFieldsProps = {
  form: FormExampleFormApi
}

/**
 * The `addresses` array field: add and remove rows; each ZIP checks its slice of the schema as it changes. Focus
 * follows the list: a new row focuses its Label, a removed row hands focus to the neighbouring Remove button, or to
 * Add when the list is empty. `flushSync` renders the change first, so the target exists when it is focused.
 */
export function AddressFields({ form }: AddressFieldsProps) {
  const fieldsetRef = useRef<HTMLFieldSetElement>(null)

  const focusIn = (selector: string) => fieldsetRef.current?.querySelector<HTMLElement>(selector)?.focus()

  return (
    <fieldset className="flex min-w-0 flex-col gap-4" ref={fieldsetRef}>
      <legend className="mb-4 font-semibold text-sm">Addresses</legend>
      <form.Field mode="array" name="addresses">
        {(arrayField) => {
          const addRow = () => {
            const index = arrayField.state.value.length
            flushSync(() => arrayField.pushValue({ ...emptyFormExampleAddress }))
            focusIn(`input[name="addresses[${index}].label"]`)
          }
          const removeRow = (index: number) => {
            const remaining = arrayField.state.value.length - 1
            flushSync(() => arrayField.removeValue(index))
            const target = focusTargetAfterRemove(index, remaining)
            focusIn(target === 'add' ? '[data-add-address]' : `[data-remove-address="${target}"]`)
          }
          return (
            <>
              {arrayField.state.value.length === 0 ? (
                <p className="text-muted-foreground text-sm">No addresses yet.</p>
              ) : null}
              {arrayField.state.value.map((_, index) => (
                // The fields are bound by index (`addresses[${index}]`), so the row is too, as TanStack Form documents.
                <AddressRow form={form} index={index} key={index} onRemove={() => removeRow(index)} />
              ))}
              <div>
                <Button data-add-address="" onClick={addRow} type="button" variant="outline">
                  <PlusIcon aria-hidden="true" />
                  Add address
                </Button>
              </div>
            </>
          )
        }}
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

      <form.Field name={`addresses[${index}].zip`} validators={zipFieldValidators}>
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
        <Button data-remove-address={index} onClick={onRemove} size="sm" type="button" variant="destructive-outline">
          <Trash2Icon aria-hidden="true" />
          Remove address {index + 1}
        </Button>
      </div>
    </div>
  )
}
