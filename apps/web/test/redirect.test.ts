import { describe, expect, test } from 'bun:test'
import { adminRedirectTarget } from '../src/features/auth/lib/redirect'

const admin = 'http://localhost:4000'

describe('adminRedirectTarget', () => {
  test('keeps an admin path, with its query', () => {
    expect(adminRedirectTarget('/tasks?x=1', admin)).toBe('http://localhost:4000/tasks?x=1')
  })

  test('keeps a full URL on the admin origin', () => {
    expect(adminRedirectTarget('http://localhost:4000/tasks', admin)).toBe('http://localhost:4000/tasks')
  })

  test.each([
    ['another origin', 'http://evil.example/x'],
    ['the admin host on another port', 'http://localhost:4001/x'],
    ['the admin host on https', 'https://localhost:4000/x'],
    ['a protocol-relative URL', '//evil.example'],
    ['a protocol-relative URL with a backslash', '/\\evil.example'],
    ['a protocol-relative URL hidden by a tab', '/\t/evil.example'],
    ['a javascript: URL', 'javascript:alert(1)'],
    ['an empty value', ''],
    ['a missing value', null],
    ['an unparsable URL', 'http://['],
  ])('sends %s to the admin home', (_name, redirect) => {
    expect(adminRedirectTarget(redirect, admin)).toBe(admin)
  })

  test('falls back to the admin home when the admin URL itself is unparsable', () => {
    expect(adminRedirectTarget('/tasks', 'not a url')).toBe('not a url')
  })
})
