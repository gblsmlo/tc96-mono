import { describe, expect, test } from 'bun:test'
import { createTaskBody, listTasksQuery, updateTaskBody } from '../src'

// The contract on its own, no database: what each schema accepts and refuses.

describe('createTaskBody', () => {
  test('trims the title', () => {
    expect(createTaskBody.parse({ title: '  Write the spec  ' })).toEqual({ title: 'Write the spec' })
  })

  test('refuses an empty title, a blank one and one over 200 characters', () => {
    for (const title of ['', '   ', 'x'.repeat(201)]) expect(createTaskBody.safeParse({ title }).success).toBe(false)
    expect(createTaskBody.safeParse({ title: 'x'.repeat(200) }).success).toBe(true)
  })

  test('refuses a field the caller may not set', () => {
    for (const extra of [{ completed: true }, { id: 7 }, { organizationId: 2 }])
      expect(createTaskBody.safeParse({ title: 'Write the spec', ...extra }).success).toBe(false)
  })
})

describe('updateTaskBody', () => {
  test('accepts the title, the completed flag, or both', () => {
    expect(updateTaskBody.parse({ completed: true })).toEqual({ completed: true })
    expect(updateTaskBody.parse({ title: ' Ship it ' })).toEqual({ title: 'Ship it' })
    expect(updateTaskBody.parse({ title: 'Ship it', completed: false })).toEqual({ title: 'Ship it', completed: false })
  })

  test('refuses the empty object, a blank title and an organization', () => {
    expect(updateTaskBody.safeParse({}).success).toBe(false)
    expect(updateTaskBody.safeParse({ title: '  ' }).success).toBe(false)
    expect(updateTaskBody.safeParse({ completed: true, organizationId: 2 }).success).toBe(false)
  })
})

describe('listTasksQuery', () => {
  test('coerces the strings of a query and fills the defaults', () => {
    expect(listTasksQuery.parse({ limit: '5' })).toEqual({ limit: 5, offset: 0 })
    expect(listTasksQuery.safeParse({ limit: '0' }).success).toBe(false)
  })
})
