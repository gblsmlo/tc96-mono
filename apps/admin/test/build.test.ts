import { describe, expect, test } from 'bun:test'
import { buildAdmin } from '../build'

describe('buildAdmin', () => {
  test(
    'writes the server entry that start and the Dockerfile run',
    async () => {
      const entry = await buildAdmin()
      expect(entry.endsWith('/.output/server/index.mjs')).toBe(true)
      expect(await Bun.file(entry).exists()).toBe(true)
    },
    { timeout: 60_000 },
  )
})
