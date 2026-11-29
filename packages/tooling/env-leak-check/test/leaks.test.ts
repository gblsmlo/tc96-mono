import { describe, expect, test } from 'bun:test'
import { findLeaks, SERVER_CANARIES } from '../src/leaks'

describe('findLeaks', () => {
  test('names the variable and the file a canary value reached', () => {
    const files = [
      { path: 'a.js', content: `fetch("${SERVER_CANARIES.API_URL}")` },
      { path: 'b.js', content: 'const PUBLIC_API_URL = "https://api.example.com"' },
    ]
    expect(findLeaks(files)).toEqual([{ file: 'a.js', variable: 'API_URL' }])
  })

  test('ignores a variable name without its value', () => {
    expect(findLeaks([{ path: 'a.js', content: 'BETTER_AUTH_SECRET' }])).toEqual([])
  })
})
