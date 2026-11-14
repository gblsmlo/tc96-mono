import { afterEach, beforeEach, describe, expect, jest, mock, spyOn, test } from 'bun:test'
import { FieldApi, FormApi } from '@tanstack/react-form'
import { DEMO_EMAIL_CHECK_DELAY_MS, emailTakenMessage } from '../src/features/form-example/lib/email-availability'
import { fieldErrorMessage } from '../src/features/form-example/lib/field-error-message'
import {
  EMAIL_CHECK_DEBOUNCE_MS,
  emailFieldValidators,
  nameFieldListeners,
  nameFieldValidators,
  zipFieldValidators,
} from '../src/features/form-example/lib/form-example-field-validators'
import { formExampleFormOptions } from '../src/features/form-example/lib/form-example-form-options'
import { emptyFormExampleAddress, type FormExampleValues } from '../src/features/form-example/lib/form-example-schema'

// Headless: the options the hook passes to `useForm` and the validator objects the components pass to `form.Field`,
// on a FormApi/FieldApi without React or a DOM.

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

type ExampleForm = ReturnType<typeof createForm>['form']

function errorAt(form: ExampleForm, name: Parameters<ExampleForm['getFieldMeta']>[0]) {
  return fieldErrorMessage(form.getFieldMeta(name)?.errors ?? [])
}

function mountName(form: ExampleForm) {
  const field = new FieldApi({ form, name: 'name', validators: nameFieldValidators, listeners: nameFieldListeners })
  field.mount()
  return field
}

function mountEmail(form: ExampleForm) {
  const field = new FieldApi({ form, name: 'email', validators: emailFieldValidators })
  field.mount()
  return field
}

/** Lets the promise chains between the timers run (the form awaits before it schedules the debounce). */
async function flush() {
  for (let i = 0; i < 20; i++) await Promise.resolve()
}

/** Moves the fake clock by `ms`, with the microtasks before and after. */
async function advance(ms: number) {
  await flush()
  jest.advanceTimersByTime(ms)
  await flush()
}

/** Runs every pending debounce and demo check to the end. */
async function settle() {
  for (let i = 0; i < 5; i++) await advance(EMAIL_CHECK_DEBOUNCE_MS + DEMO_EMAIL_CHECK_DELAY_MS)
}

/** A stand-in for the `<form>`: its named inputs in DOM order, each recording whether it got focus. */
function fakeFormElement(names: string[]) {
  const focused: string[] = []
  const inputs = names.map((name) => ({ name, focus: () => focused.push(name) }))
  const formElement = { querySelectorAll: () => inputs } as unknown as HTMLFormElement
  return { formElement, focused }
}

describe('formExampleFormOptions', () => {
  afterEach(() => {
    mock.restore()
  })

  test('blocks the submit of the defaults and marks the two required fields', async () => {
    const { form, submissions } = createForm()

    await form.handleSubmit()

    expect(submissions).toEqual([])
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

  test('an invalid submit calls onSubmitInvalid, which focuses the first invalid field in DOM order', async () => {
    const onSubmitInvalid = spyOn(formExampleFormOptions, 'onSubmitInvalid')
    const { form, submissions } = createForm()
    form.setFieldValue('name', 'Jane Doe')
    const { formElement, focused } = fakeFormElement(['name', 'email'])

    await form.handleSubmit({ formElement })

    expect(submissions).toEqual([])
    expect(onSubmitInvalid).toHaveBeenCalledTimes(1)
    expect(focused).toEqual(['email'])
  })

  test('every invalid submit calls onSubmitInvalid again, not only the first', async () => {
    const onSubmitInvalid = spyOn(formExampleFormOptions, 'onSubmitInvalid')
    const { form } = createForm()
    const { formElement, focused } = fakeFormElement(['name', 'email'])

    await form.handleSubmit({ formElement })
    await form.handleSubmit({ formElement })

    expect(onSubmitInvalid).toHaveBeenCalledTimes(2)
    expect(focused).toEqual(['name', 'name'])
  })
})

describe('nameFieldValidators and nameFieldListeners', () => {
  test('check on blur first: typing alone shows no error', () => {
    const { form } = createForm()
    const name = mountName(form)

    name.handleChange('J')
    expect(name.state.meta.errors).toEqual([])

    name.handleBlur()
    expect(fieldErrorMessage(name.state.meta.errors)).toBe('Name must be at least 2 characters.')
  })

  test('once it shows an error, each change checks it again without leaving the field', () => {
    const { form } = createForm()
    const name = mountName(form)
    name.handleChange('J')
    name.handleBlur()

    name.handleChange('Jo')
    expect(name.state.meta.errors).toEqual([])

    // Fixed again: back to blur first.
    name.handleChange('J')
    expect(name.state.meta.errors).toEqual([])
  })

  test('the error of a failed submit clears once the name is fixed', async () => {
    const { form } = createForm()
    const name = mountName(form)

    await form.handleSubmit()
    expect(fieldErrorMessage(name.state.meta.errors)).toBe('Name must be at least 2 characters.')

    name.handleChange('J')
    expect(fieldErrorMessage(name.state.meta.errors)).toBe('Name must be at least 2 characters.')

    name.handleChange('Jo')
    expect(name.state.meta.errors).toEqual([])
  })
})

describe('zipFieldValidators', () => {
  test('check the row ZIP as it changes', () => {
    const { form } = createForm()
    form.pushFieldValue('addresses', { ...emptyFormExampleAddress })
    const zip = new FieldApi({ form, name: 'addresses[0].zip', validators: zipFieldValidators })
    zip.mount()

    zip.handleChange('123')
    expect(fieldErrorMessage(zip.state.meta.errors)).toBe('ZIP must be 4 to 10 digits.')

    zip.handleChange('1234')
    expect(zip.state.meta.errors).toEqual([])
  })
})

describe('emailFieldValidators (demo availability check)', () => {
  beforeEach(() => {
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  test('the format fails at once and skips the availability check', async () => {
    const { form } = createForm()
    const email = mountEmail(form)

    email.handleChange('jane')
    await flush()

    expect(fieldErrorMessage(email.state.meta.errors)).toBe('Enter a valid email address.')
    expect(email.state.meta.isValidating).toBe(false)
  })

  test('a taken email shows the error after the debounce and the check', async () => {
    const { form } = createForm()
    const email = mountEmail(form)

    email.handleChange('taken@example.com')
    await advance(EMAIL_CHECK_DEBOUNCE_MS - 1)
    expect(email.state.meta.isValidating).toBe(true)
    expect(email.state.meta.errors).toEqual([])

    await settle()
    expect(email.state.meta.isValidating).toBe(false)
    expect(fieldErrorMessage(email.state.meta.errors)).toBe(emailTakenMessage)
  })

  test('a taken email blocks the submit', async () => {
    const { form, submissions } = createForm()
    const email = mountEmail(form)
    form.setFieldValue('name', 'Jane Doe')
    email.handleChange('taken@example.com')
    await settle()

    const submitted = form.handleSubmit()
    await settle()
    await submitted

    expect(submissions).toEqual([])
    expect(fieldErrorMessage(email.state.meta.errors)).toBe(emailTakenMessage)
  })

  test('a free email lets the submit through after the check', async () => {
    const { form, submissions } = createForm()
    const email = mountEmail(form)
    form.setFieldValue('name', 'Jane Doe')
    email.handleChange('free@example.com')
    await settle()

    const submitted = form.handleSubmit()
    await settle()
    await submitted

    expect(submissions.map((values) => values.email)).toEqual(['free@example.com'])
  })

  test('a change clears the "taken" error at once, before the next check runs', async () => {
    const { form } = createForm()
    const email = mountEmail(form)
    email.handleChange('taken@example.com')
    await settle()
    expect(fieldErrorMessage(email.state.meta.errors)).toBe(emailTakenMessage)

    email.handleChange('free@example.com')
    expect(email.state.meta.errors).toEqual([])

    await settle()
    expect(email.state.meta.errors).toEqual([])
  })

  test('a stale "taken" result does not land on a newer value', async () => {
    const { form } = createForm()
    const email = mountEmail(form)
    email.handleChange('taken@example.com')
    await advance(EMAIL_CHECK_DEBOUNCE_MS)
    // The check of taken@example.com is in flight now.
    email.handleChange('free@example.com')

    await settle()

    expect(email.state.value).toBe('free@example.com')
    expect(email.state.meta.errors).toEqual([])
    expect(email.state.meta.isValidating).toBe(false)
  })

  test('a stale "free" result does not hide the error of a newer taken value', async () => {
    const { form } = createForm()
    const email = mountEmail(form)
    email.handleChange('free@example.com')
    await advance(EMAIL_CHECK_DEBOUNCE_MS)
    email.handleChange('taken@example.com')

    await settle()

    expect(fieldErrorMessage(email.state.meta.errors)).toBe(emailTakenMessage)
  })
})
