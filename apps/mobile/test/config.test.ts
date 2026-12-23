import { describe, expect, test } from 'bun:test'
import app from '../app.json'
import { APP_SCHEME } from '../src/config/constants'
import { parseMobileEnv } from '../src/config/parse-env'
import { signInErrors } from '../src/features/auth/lib/sign-in-errors'

describe('the app config', () => {
  test('app.json declares the scheme the auth client sends', () => {
    expect(app.expo.scheme).toBe(APP_SCHEME)
  })

  test('the app builds for the phone only', () => {
    expect(app.expo.platforms).toEqual(['ios', 'android'])
  })

  test('process.env is read in one file, with dot notation: Expo replaces nothing else', async () => {
    const readers = []
    for await (const path of new Bun.Glob('src/**/*.{ts,tsx}').scan({ cwd: `${import.meta.dir}/..` })) {
      const code = (await Bun.file(`${import.meta.dir}/../${path}`).text()).replace(/\/\*[\s\S]*?\*\//g, '')
      if (code.includes('process.env')) readers.push({ path, reads: code.match(/process\.env\S*/g) })
    }
    expect(readers).toEqual([{ path: 'src/config/env.ts', reads: ['process.env.EXPO_PUBLIC_API_URL'] }])
  })
})

describe('parseMobileEnv', () => {
  test('takes the http(s) address of the api', () => {
    expect(parseMobileEnv({ EXPO_PUBLIC_API_URL: 'http://192.168.0.10:3001' }).EXPO_PUBLIC_API_URL).toBe(
      'http://192.168.0.10:3001',
    )
  })

  test.each([undefined, '', 'localhost', 'tc96://api'])('refuses %p, naming the variable', (value) => {
    expect(() => parseMobileEnv({ EXPO_PUBLIC_API_URL: value })).toThrow('EXPO_PUBLIC_API_URL')
  })
})

describe('signInErrors', () => {
  test('gives one message per invalid field, and none for a form that can be sent', () => {
    expect(signInErrors({ email: 'ana', password: '' })).toEqual({
      email: 'Informe um e-mail válido.',
      password: 'Informe sua senha.',
    })
    expect(signInErrors({ email: 'ana@example.com', password: 'x' })).toBeUndefined()
  })
})
