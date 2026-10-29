import { useId } from 'react'
import type { SignupFormApi } from '../hooks/use-signup-form'
import { validateZip } from '../lib/validators'
import { FieldMessage } from './field-message'

type AddressFieldsProps = {
  form: SignupFormApi
}

export function AddressFields({ form }: AddressFieldsProps) {
  return (
    <fieldset>
      <legend>Addresses</legend>
      <form.Field name="addresses" mode="array">
        {(arrayField) => (
          <>
            {arrayField.state.value.map((_, index) => (
              <AddressRow key={index} form={form} index={index} onRemove={() => arrayField.removeValue(index)} />
            ))}
            <button type="button" onClick={() => arrayField.pushValue({ label: '', street: '', city: '', zip: '' })}>
              Add address
            </button>
          </>
        )}
      </form.Field>
    </fieldset>
  )
}

type AddressRowProps = {
  form: SignupFormApi
  index: number
  onRemove: () => void
}

function AddressRow({ form, index, onRemove }: AddressRowProps) {
  const labelId = useId()
  const streetId = useId()
  const cityId = useId()
  const zipId = useId()

  return (
    <div className="address-row">
      <div className="field">
        <label htmlFor={labelId}>Label</label>
        <form.Field name={`addresses[${index}].label`}>
          {(field) => (
            <input
              id={labelId}
              type="text"
              value={field.state.value}
              onChange={(event) => field.handleChange(event.target.value)}
            />
          )}
        </form.Field>
      </div>

      <div className="field">
        <label htmlFor={streetId}>Street</label>
        <form.Field name={`addresses[${index}].street`}>
          {(field) => (
            <input
              id={streetId}
              type="text"
              value={field.state.value}
              onChange={(event) => field.handleChange(event.target.value)}
            />
          )}
        </form.Field>
      </div>

      <div className="field">
        <label htmlFor={cityId}>City</label>
        <form.Field name={`addresses[${index}].city`}>
          {(field) => (
            <input
              id={cityId}
              type="text"
              value={field.state.value}
              onChange={(event) => field.handleChange(event.target.value)}
            />
          )}
        </form.Field>
      </div>

      <div className="field">
        <label htmlFor={zipId}>ZIP</label>
        <form.Field name={`addresses[${index}].zip`} validators={{ onChange: ({ value }) => validateZip(value) }}>
          {(field) => (
            <>
              <input
                id={zipId}
                type="text"
                inputMode="numeric"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
                onBlur={field.handleBlur}
                aria-invalid={field.state.meta.errors.length > 0}
                aria-describedby={`${zipId}-message`}
              />
              <FieldMessage id={`${zipId}-message`} error={field.state.meta.errors[0]} />
            </>
          )}
        </form.Field>
      </div>

      <button type="button" onClick={onRemove}>
        Remove address {index + 1}
      </button>
    </div>
  )
}
