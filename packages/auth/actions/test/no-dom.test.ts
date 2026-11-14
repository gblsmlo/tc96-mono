import { describe, expect, test } from 'bun:test'

// No bunfig.toml preload registers a DOM for @tc96/auth-actions: its entry is browser, but it touches the platform only through fetch, URL and a spied window.location, so its tests run without a DOM, and stay that way.
// @tc96/boundaries refuses a DOM preload in a package without a browser entry; this proves the tests see none.
describe('@tc96/auth-actions tests without a DOM', () => {
  // Read off globalThis: the package's tsconfig has no DOM lib, so the bare names would not even typecheck.
  test('there is no document and no window', () => {
    expect(typeof Reflect.get(globalThis, 'document')).toBe('undefined')
    expect(typeof Reflect.get(globalThis, 'window')).toBe('undefined')
    expect('document' in globalThis || 'window' in globalThis).toBe(false)
  })
})
