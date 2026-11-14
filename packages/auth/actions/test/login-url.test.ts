import { describe, expect, test } from 'bun:test'
import { loginUrl } from '../src/login-url'

describe('loginUrl', () => {
  test('points at /sign-in on the web origin by default', () => {
    expect(loginUrl('http://localhost:3000')).toBe('http://localhost:3000/sign-in')
  })

  test('adds returnTo as ?redirect=', () => {
    expect(loginUrl('http://localhost:3000', { returnTo: 'http://localhost:4000/users?page=2' })).toBe(
      'http://localhost:3000/sign-in?redirect=http%3A%2F%2Flocalhost%3A4000%2Fusers%3Fpage%3D2',
    )
    const url = new URL(loginUrl('http://localhost:3000', { returnTo: '/users' }))
    expect(url.searchParams.get('redirect')).toBe('/users')
  })

  test('takes another path, as the lemind web uses /login', () => {
    expect(loginUrl('https://lemind.example/app/', { path: '/login', returnTo: '/x' })).toBe(
      'https://lemind.example/login?redirect=%2Fx',
    )
  })
})
