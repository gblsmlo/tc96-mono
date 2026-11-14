import { describe, expect, test } from 'bun:test'
import { FieldApi, FormApi } from '@tanstack/react-form'
import { fieldErrorMessage } from '../src/features/form-example/lib/field-error-message'
import { formExampleFormOptions } from '../src/features/form-example/lib/form-example-form-options'
import {
  emptyFormExampleAddress,
  type FormExampleValues,
  formExampleNameSchema,
} from '../src/features/form-example/lib/form-example-schema'

// Headless: the same options the hook passes to `useForm`, on a FormApi without React or a DOM. It proves the wiring
// the page depends on: the schema on submit blocks the submit and lands each issue on its field's path.
function createForm() {
  const submissions: FormExampleValues[] = []
  const form = new FormApi({
    ...formExampleFormOptions,
    onSubmit: ({ value }) => {
      submissions.push(value)
    },
  })
  form.mount()
  return { form, submissions }
}

function errorAt(form: ReturnType<typeof createForm>['form'], name: Parameters<typeof form.getFieldMeta>[0]) {
  return fieldErrorMessage(form.getFieldMeta(name)?.errors ?? [])
}

describe('formExampleFormOptions', () => {
  test('blocks the submit of the defaults and marks the two required fields', async () => {
    const { form, submissions } = createForm()

    await form.handleSubmit()

    expect(submissions).toEqual([])
    expect(form.state.canSubmit).toBe(false)
    expect(errorAt(form, 'name')).toBe('Name must be at least 2 characters.')
    expect(errorAt(form, 'email')).toBe('Enter a valid email address.')
  })

  test('maps an address issue to the row that has it', async () => {
    const { form, submissions } = createForm()
    form.setFieldValue('name', 'Jane Doe')
    form.setFieldValue('email', 'jane@example.com')
    form.pushFieldValue('addresses', { ...emptyFormExampleAddress, zip: '12345' })
    form.pushFieldValue('addresses', { ...emptyFormExampleAddress, zip: '12' })

    await form.handleSubmit()

    expect(submissions).toEqual([])
    expect(errorAt(form, 'addresses[0].zip')).toBeUndefined()
    expect(errorAt(form, 'addresses[1].zip')).toBe('ZIP must be 4 to 10 digits.')
  })

  test('submits valid values, nested preferences and addresses included', async () => {
    const { form, submissions } = createForm()
    form.setFieldValue('name', 'Jane Doe')
    form.setFieldValue('email', 'jane@example.com')
    form.setFieldValue('preferences.theme', 'dark')
    form.setFieldValue('preferences.notifications.sms', true)
    form.pushFieldValue('addresses', { label: 'Home', street: '1 Main St', city: 'Springfield', zip: '1234' })
    form.removeFieldValue('addresses', 0)
    form.pushFieldValue('addresses', { label: 'Work', street: '2 Side St', city: 'Shelbyville', zip: '98765' })

    await form.handleSubmit()

    expect(submissions).toEqual([
      {
        name: 'Jane Doe',
        email: 'jane@example.com',
        preferences: { theme: 'dark', notifications: { email: true, sms: true } },
        addresses: [{ label: 'Work', street: '2 Side St', city: 'Shelbyville', zip: '98765' }],
      },
    ])
  })

  test('a field with its slice of the schema clears the submit error once fixed', async () => {
    const { form } = createForm()
    const name = new FieldApi({ form, name: 'name', validators: { onChange: formExampleNameSchema } })
    name.mount()

    await form.handleSubmit()
    expect(fieldErrorMessage(name.state.meta.errors)).toBe('Name must be at least 2 characters.')

    name.handleChange('J')
    expect(fieldErrorMessage(name.state.meta.errors)).toBe('Name must be at least 2 characters.')

    name.handleChange('Jo')
    expect(name.state.meta.errors).toEqual([])
  })
})
