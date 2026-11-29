import { describe, expect, test } from 'bun:test'
import { edgeRoutes, upstreamFor } from '../src/routes'

const routes = edgeRoutes('tc96.localhost', {
  web: 'http://localhost:3000',
  admin: 'http://localhost:4000',
  api: 'http://localhost:3001',
})

describe('upstreamFor', () => {
  test('maps the bare domain to the web, app. to the admin and api. to the api', () => {
    expect(upstreamFor('tc96.localhost', routes)).toBe('http://localhost:3000')
    expect(upstreamFor('app.tc96.localhost', routes)).toBe('http://localhost:4000')
    expect(upstreamFor('api.tc96.localhost', routes)).toBe('http://localhost:3001')
  })

  test('ignores the port and the case of the Host header', () => {
    expect(upstreamFor('App.Tc96.Localhost:8080', routes)).toBe('http://localhost:4000')
  })

  test('serves no other host', () => {
    for (const host of [null, '', 'localhost', 'evil.example', 'x.app.tc96.localhost', 'tc96.localhost.evil.example']) {
      expect(upstreamFor(host, routes)).toBeUndefined()
    }
  })
})
