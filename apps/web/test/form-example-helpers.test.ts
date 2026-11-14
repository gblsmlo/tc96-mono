import { describe, expect, test } from 'bun:test'
import { DEMO_TAKEN_EMAILS, isEmailAvailable } from '../src/features/form-example/lib/email-availability'
import { fieldErrorMessage } from '../src/features/form-example/lib/field-error-message'
import { countCompletedRequiredFields, REQUIRED_FIELD_COUNT } from '../src/features/form-example/lib/required-fields'

describe('isEmailAvailable (demo list)', () => {
  test('answers false for a listed email, ignoring case and surrounding spaces', async () => {
    expect(DEMO_TAKEN_EMAILS).toContain('taken@example.com')
    expect(await isEmailAvailable('taken@example.com', 0)).toBe(false)
    expect(await isEmailAvailable('  Taken@Example.com ', 0)).toBe(false)
  })

  test('answers true for any other email', async () => {
    expect(await isEmailAvailable('free@example.com', 0)).toBe(true)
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

describe('countCompletedRequiredFields', () => {
  test('counts the name and the email that pass the schema', () => {
    expect(REQUIRED_FIELD_COUNT).toBe(2)
    expect(countCompletedRequiredFields({ name: '', email: '' })).toBe(0)
    expect(countCompletedRequiredFields({ name: 'Jo', email: 'jane' })).toBe(1)
    expect(countCompletedRequiredFields({ name: ' J ', email: 'jane@example.com' })).toBe(1)
    expect(countCompletedRequiredFields({ name: 'Jo', email: 'jane@example.com' })).toBe(2)
  })
})
