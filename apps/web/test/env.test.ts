import { describe, expect, test } from 'bun:test'

// The web reads the other apps' origins from PUBLIC_* variables; the committed template carries
// the local defaults on their ports (api 3000, admin 4000).

const example = await Bun.file(`${import.meta.dir}/../.env.example`).text()
const value = (name: string) => example.match(new RegExp(`^${name}=(.*)$`, 'm'))?.[1]

describe('web .env.example', () => {
  test('points PUBLIC_API_URL at the api', () => {
    expect(value('PUBLIC_API_URL')).toBe('http://localhost:3000')
  })

  test('points PUBLIC_ADMIN_URL at the admin', () => {
    expect(value('PUBLIC_ADMIN_URL')).toBe('http://localhost:4000')
  })
})
