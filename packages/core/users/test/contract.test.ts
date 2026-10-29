import { describe, expect, test } from 'bun:test'
import { createUserBody, listUsersQuery, updateUserBody } from '../src'

// The contract on its own, no database: what each schema accepts and refuses.

describe('createUserBody', () => {
  test('trims the name and lowercases the email', () => {
    expect(createUserBody.parse({ name: '  Ada  ', email: ' ADA@Example.com ' })).toEqual({
      name: 'Ada',
      email: 'ada@example.com',
    })
  })

  test('refuses a field the caller may not set, and a malformed email', () => {
    expect(createUserBody.safeParse({ name: 'Ada', email: 'ada@example.com', id: 7 }).success).toBe(false)
    expect(createUserBody.safeParse({ name: 'Ada', email: 'not-an-email' }).success).toBe(false)
  })
})

describe('updateUserBody', () => {
  test('accepts one field and refuses the empty object', () => {
    expect(updateUserBody.parse({ name: 'Ada King' })).toEqual({ name: 'Ada King' })
    expect(updateUserBody.safeParse({}).success).toBe(false)
  })
})

describe('listUsersQuery', () => {
  test('coerces the strings of a query and fills the defaults', () => {
    expect(listUsersQuery.parse({ limit: '5' })).toEqual({ limit: 5, offset: 0 })
    expect(listUsersQuery.safeParse({ limit: '0' }).success).toBe(false)
  })
})
