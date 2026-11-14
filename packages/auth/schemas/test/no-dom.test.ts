import { describe, expect, test } from 'bun:test'

// No bunfig.toml preload registers a DOM for @tc96/auth-schemas: its entries are isomorphic, so its tests run where a database package runs: without a DOM.
// @tc96/boundaries refuses a DOM preload in a package without a browser entry; this proves the tests see none.
describe('@tc96/auth-schemas tests without a DOM', () => {
  // Read off globalThis: the package's tsconfig has no DOM lib, so the bare names would not even typecheck.
  test('there is no document and no window', () => {
    expect(typeof Reflect.get(globalThis, 'document')).toBe('undefined')
    expect(typeof Reflect.get(globalThis, 'window')).toBe('undefined')
    expect('document' in globalThis || 'window' in globalThis).toBe(false)
  })
})
