import { describe, expect, test } from 'bun:test'

// No import of the DOM: the globals below exist only because bunfig.toml preloads @tc96/test-kit/happy-dom for
// `bun test` in this directory.
describe('DOM preload of @tc96/auth-hooks', () => {
  test('bun test runs with the happy-dom globals registered by the preload of @tc96/test-kit', () => {
    expect(typeof document).toBe('object')
    expect(typeof window).toBe('object')
    expect(window.navigator.userAgent).toContain('HappyDOM')
  })

  test('the document accepts and queries elements', () => {
    const button = document.createElement('button')
    button.textContent = 'Entrar'
    document.body.append(button)
    expect(document.querySelector('button')?.textContent).toBe('Entrar')
    button.remove()
  })
})
