import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { redirectTo } from '../src/redirect-to'

// This package runs its tests without a DOM: the test installs the one global redirectTo reads, and gives back
// whatever was there before (nothing, under bun test), so no other file sees a `window`.
const original = Object.getOwnPropertyDescriptor(globalThis, 'window')
const assign = mock((_url: string) => {})

beforeEach(() => {
  assign.mockClear()
  Object.defineProperty(globalThis, 'window', { value: { location: { assign } }, configurable: true, writable: true })
})

afterEach(() => {
  if (original) Object.defineProperty(globalThis, 'window', original)
  else Reflect.deleteProperty(globalThis, 'window')
})

describe('redirectTo', () => {
  test('hands the given URL to window.location.assign', () => {
    redirectTo('http://localhost:4000/dashboard')

    expect(assign).toHaveBeenCalledTimes(1)
    expect(assign).toHaveBeenCalledWith('http://localhost:4000/dashboard')
  })
})
