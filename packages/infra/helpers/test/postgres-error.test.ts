import { describe, expect, test } from 'bun:test'
import { CHECK_VIOLATION, UNIQUE_VIOLATION, hasSqlState, violatedConstraint } from '../src/postgres-error'

const driverError = (fields: Record<string, unknown>) => Object.assign(new Error('driver'), fields)
const wrapped = (cause: Error) => new Error('Failed query', { cause })

describe('hasSqlState', () => {
  test('finds the SQLSTATE in code or errno, through the cause chain', () => {
    expect(hasSqlState(wrapped(driverError({ code: CHECK_VIOLATION })), CHECK_VIOLATION)).toBe(true)
    expect(hasSqlState(driverError({ errno: CHECK_VIOLATION }), CHECK_VIOLATION)).toBe(true)
    expect(hasSqlState(new Error('other'), CHECK_VIOLATION)).toBe(false)
  })
})

describe('violatedConstraint', () => {
  test('reads the name from the wrapped driver error, in either field', () => {
    expect(violatedConstraint(wrapped(driverError({ code: UNIQUE_VIOLATION, constraint: 'items_active_idx' })))).toBe(
      'items_active_idx',
    )
    expect(violatedConstraint(wrapped(driverError({ code: UNIQUE_VIOLATION, constraint_name: 'items_pkey' })))).toBe(
      'items_pkey',
    )
  })

  test('answers undefined when no error in the chain names one', () => {
    expect(violatedConstraint(wrapped(driverError({ code: UNIQUE_VIOLATION })))).toBeUndefined()
    expect(violatedConstraint('not an error')).toBeUndefined()
  })
})
