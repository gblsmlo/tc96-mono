import { describe, expect, it } from 'bun:test'
import { z } from 'zod'
import { createEnv, databaseEnv, nodeEnv, serverEnv } from '../src'

describe('createEnv', () => {
  it('parses and coerces a valid source', () => {
    const env = createEnv({ ...databaseEnv, ...serverEnv }, { DATABASE_URL: 'postgres://localhost/db', PORT: '4000' })
    expect(env).toEqual({ DATABASE_URL: 'postgres://localhost/db', PORT: 4000 })
  })

  it('applies defaults', () => {
    expect(createEnv(serverEnv, {}).PORT).toBe(3000)
  })

  it('takes an unset NODE_ENV for production, the side a guard refuses', () => {
    expect(createEnv(nodeEnv, {}).NODE_ENV).toBe('production')
  })

  it('names every bad key in the error', () => {
    expect(() => createEnv({ ...databaseEnv, NAME: z.string().min(1) }, { DATABASE_URL: 'nope' })).toThrow(
      /DATABASE_URL, NAME/,
    )
  })
})
