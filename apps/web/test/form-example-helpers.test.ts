import { describe, expect, test } from 'bun:test'
import { focusTargetAfterRemove } from '../src/features/form-example/lib/address-focus'
import { DEMO_TAKEN_EMAILS, isEmailAvailable } from '../src/features/form-example/lib/email-availability'
import { fieldErrorMessage } from '../src/features/form-example/lib/field-error-message'
import { firstInvalidFieldName } from '../src/features/form-example/lib/invalid-fields'
import { countCompletedRequiredFields, REQUIRED_FIELD_COUNT } from '../src/features/form-example/lib/required-fields'

describe('isEmailAvailable (demo list)', () => {
  test('answers false for a listed email, ignoring case and surrounding spaces', async () => {
    expect(DEMO_TAKEN_EMAILS).toContain('taken@example.com')
    expect(await isEmailAvailable('taken@example.com', { delayMs: 0 })).toBe(false)
    expect(await isEmailAvailable('  Taken@Example.com ', { delayMs: 0 })).toBe(false)
  })

  test('answers true for any other email', async () => {
    expect(await isEmailAvailable('free@example.com', { delayMs: 0 })).toBe(true)
  })

  test('an abort cancels the pending check and rejects with the reason', async () => {
    const controller = new AbortController()
    const check = isEmailAvailable('free@example.com', { delayMs: 10_000, signal: controller.signal })

    controller.abort(new Error('superseded'))

    await expect(check).rejects.toThrow('superseded')
  })

  test('an already aborted signal rejects without waiting', async () => {
    const controller = new AbortController()
    controller.abort(new Error('gone'))

    await expect(isEmailAvailable('free@example.com', { delayMs: 10_000, signal: controller.signal })).rejects.toThrow(
      'gone',
    )
  })
})

describe('fieldErrorMessage', () => {
  test('reads the message of a Standard Schema issue', () => {
    expect(fieldErrorMessage([{ message: 'Too short.', path: ['name'] }])).toBe('Too short.')
  })

  test('reads a string error, as the async validator returns', () => {
    expect(fieldErrorMessage(['This email is already taken.'])).toBe('This email is already taken.')
  })

  test('returns the first message and skips what carries none', () => {
    expect(fieldErrorMessage([undefined, '', { code: 'x' }, 'First.', { message: 'Second.' }])).toBe('First.')
  })

  test('returns undefined without errors', () => {
    expect(fieldErrorMessage([])).toBeUndefined()
  })
})

describe('firstInvalidFieldName', () => {
  const fieldMeta = {
    name: { errors: [] },
    email: { errors: [{ message: 'Enter a valid email address.' }] },
    'addresses[0].zip': { errors: ['ZIP must be 4 to 10 digits.'] },
  }

  test('follows the order of the names it is given (the DOM order), not the order of the meta', () => {
    expect(firstInvalidFieldName(['name', 'email', 'addresses[0].zip'], fieldMeta)).toBe('email')
    expect(firstInvalidFieldName(['addresses[0].zip', 'email'], fieldMeta)).toBe('addresses[0].zip')
  })

  test('skips names without meta and returns undefined when nothing is invalid', () => {
    expect(firstInvalidFieldName(['unknown', 'name'], fieldMeta)).toBeUndefined()
  })
})

describe('focusTargetAfterRemove', () => {
  test('the row that takes the removed place, else the one before it', () => {
    expect(focusTargetAfterRemove(0, 2)).toBe(0)
    expect(focusTargetAfterRemove(1, 2)).toBe(1)
    expect(focusTargetAfterRemove(2, 2)).toBe(1)
  })

  test('the Add button when no row is left', () => {
    expect(focusTargetAfterRemove(0, 0)).toBe('add')
  })
})

describe('countCompletedRequiredFields', () => {
  test('counts the name and the email that pass the schema', () => {
    expect(REQUIRED_FIELD_COUNT).toBe(2)
    expect(countCompletedRequiredFields({ name: '', email: '' })).toBe(0)
    expect(countCompletedRequiredFields({ name: 'Jo', email: 'jane' })).toBe(1)
    expect(countCompletedRequiredFields({ name: ' J ', email: 'jane@example.com' })).toBe(1)
    expect(countCompletedRequiredFields({ name: 'Jo', email: 'jane@example.com' })).toBe(2)
  })
})
