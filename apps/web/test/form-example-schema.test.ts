import { describe, expect, test } from 'bun:test'
import {
  defaultFormExampleValues,
  emptyFormExampleAddress,
  type FormExampleValues,
  formExampleSchema,
} from '../src/features/form-example/lib/form-example-schema'

const valid: FormExampleValues = {
  name: 'Jane Doe',
  email: 'jane@example.com',
  preferences: { theme: 'dark', notifications: { email: true, sms: false } },
  addresses: [{ label: 'Home', street: '1 Main St', city: 'Springfield', zip: '12345' }],
}

function withName(name: string) {
  return { ...valid, name }
}

function withEmail(email: string) {
  return { ...valid, email }
}

function withZip(zip: string) {
  return { ...valid, addresses: [{ ...emptyFormExampleAddress, zip }] }
}

/** The issues of a failed parse, as `path: message`, the shape TanStack Form maps to its fields. */
function issues(input: unknown): string[] {
  const result = formExampleSchema.safeParse(input)
  if (result.success) return []
  return result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`)
}

/** Only the paths of the issues, where the message is Zod's own. */
function issuePaths(input: unknown): string[] {
  const result = formExampleSchema.safeParse(input)
  if (result.success) return []
  return result.error.issues.map((issue) => issue.path.join('.'))
}

describe('formExampleSchema', () => {
  test('accepts a complete, valid input', () => {
    expect(formExampleSchema.parse(valid)).toEqual(valid)
  })

  test('rejects the defaults only for the two required fields', () => {
    expect(issues(defaultFormExampleValues)).toEqual([
      'name: Name must be at least 2 characters.',
      'email: Enter a valid email address.',
    ])
  })

  test('trims the name and the email in the parsed output', () => {
    const parsed = formExampleSchema.parse({ ...valid, name: '  Jane  ', email: ' jane@example.com ' })

    expect(parsed.name).toBe('Jane')
    expect(parsed.email).toBe('jane@example.com')
  })

  describe('name: trimmed, 2 to 120 characters', () => {
    test('accepts 2 and 120 characters', () => {
      expect(issues(withName('Jo'))).toEqual([])
      expect(issues(withName('a'.repeat(120)))).toEqual([])
    })

    test('rejects 1 and 121 characters', () => {
      expect(issues(withName('J'))).toEqual(['name: Name must be at least 2 characters.'])
      expect(issues(withName('a'.repeat(121)))).toEqual(['name: Name must be at most 120 characters.'])
    })

    test('counts after trimming', () => {
      expect(issues(withName('  J  '))).toEqual(['name: Name must be at least 2 characters.'])
      expect(issues(withName(` ${'a'.repeat(120)} `))).toEqual([])
    })
  })

  describe('email: format', () => {
    test('accepts an address, with surrounding spaces', () => {
      expect(issues(withEmail('a@b.co'))).toEqual([])
      expect(issues(withEmail('  a@b.co  '))).toEqual([])
    })

    test.each(['', 'jane', 'jane@', '@example.com', 'jane@example', 'jane doe@example.com'])('rejects %p', (email) => {
      expect(issues(withEmail(email))).toEqual(['email: Enter a valid email address.'])
    })
  })

  describe('preferences: nested objects', () => {
    test.each(['light', 'dark', 'system'] as const)('accepts the theme %p', (theme) => {
      expect(issues({ ...valid, preferences: { ...valid.preferences, theme } })).toEqual([])
    })

    test('rejects a theme outside the enum, at its nested path', () => {
      expect(issuePaths({ ...valid, preferences: { ...valid.preferences, theme: 'sepia' } })).toEqual([
        'preferences.theme',
      ])
    })

    test('requires both notification flags as booleans', () => {
      expect(issuePaths({ ...valid, preferences: { ...valid.preferences, notifications: { email: 'yes' } } })).toEqual([
        'preferences.notifications.email',
        'preferences.notifications.sms',
      ])
    })
  })

  describe('addresses: array of objects', () => {
    test('accepts an empty list', () => {
      expect(issues({ ...valid, addresses: [] })).toEqual([])
    })

    test('accepts empty label, street and city: only the ZIP has a rule', () => {
      expect(issues(withZip('1234'))).toEqual([])
    })

    test('accepts 4 and 10 digits, trimmed', () => {
      expect(issues(withZip('1234'))).toEqual([])
      expect(issues(withZip('1234567890'))).toEqual([])
      expect(issues(withZip(' 1234 '))).toEqual([])
    })

    test.each(['123', '12345678901', '12a45', '12-345', ''])('rejects the ZIP %p', (zip) => {
      expect(issues(withZip(zip))).toEqual(['addresses.0.zip: ZIP must be 4 to 10 digits.'])
    })

    test('reports each row at its own index', () => {
      const addresses = [
        { ...emptyFormExampleAddress, zip: '12345' },
        { ...emptyFormExampleAddress, zip: '1' },
        { ...emptyFormExampleAddress, zip: 'x' },
      ]

      expect(issues({ ...valid, addresses })).toEqual([
        'addresses.1.zip: ZIP must be 4 to 10 digits.',
        'addresses.2.zip: ZIP must be 4 to 10 digits.',
      ])
    })

    test('requires every key of a row', () => {
      expect(issuePaths({ ...valid, addresses: [{ zip: '12345' }] })).toEqual([
        'addresses.0.label',
        'addresses.0.street',
        'addresses.0.city',
      ])
    })
  })
})
