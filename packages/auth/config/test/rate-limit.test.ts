import { describe, expect, test } from 'bun:test'

// `ipAddressHeaders` (AUTH-03): Better Auth keys its rate limit by the client's IP, and turns the limit on only in
// production, so this runs test/rate-limit-process.ts in a process of its own with NODE_ENV=production (on PGlite).

const run = async (...args: string[]) => {
  const child = Bun.spawn(['bun', `${import.meta.dir}/rate-limit-process.ts`, ...args], {
    cwd: `${import.meta.dir}/..`,
    env: { ...process.env, NODE_ENV: 'production', TEST: '' },
    stdout: 'pipe',
    stderr: 'pipe',
  })
  const [code, stdout, stderr] = await Promise.all([
    child.exited,
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ])
  expect(code, stderr).toBe(0)
  // The result line, wherever it is: a log line of Better Auth may come before or after it.
  const result = stdout.split('\n').find((line) => line.startsWith('{"nodeEnv"'))
  if (!result) throw new Error(`no result line in the child's output:\n${stdout}\n${stderr}`)
  return { ...(JSON.parse(result) as { nodeEnv: string; clientA: number[]; clientB: number }), output: stdout + stderr }
}

describe('the rate limit of a password reset, in production', () => {
  test(
    'with ipAddressHeaders, each client IP gets its own bucket',
    async () => {
      const result = await run('reset', 'x-real-ip')
      expect(result.nodeEnv).toBe('production')
      expect(result.clientA).toEqual([200, 200, 200, 429])
      expect(result.clientB).toBe(200)
    },
    { timeout: 60_000 },
  )

  test(
    'without it, the header is not read and every client shares one bucket',
    async () => {
      const result = await run('reset')
      expect(result.clientA).toEqual([200, 200, 200, 429])
      expect(result.clientB).toBe(429)
      expect(result.output).toContain('could not determine a client IP')
    },
    { timeout: 60_000 },
  )
})

describe('the rate limit of a sign-in, in production', () => {
  test(
    'the fourth attempt within ten seconds from one IP answers 429, and another IP still signs in',
    async () => {
      const result = await run('sign-in', 'x-real-ip')
      expect(result.nodeEnv).toBe('production')
      expect(result.clientA).toEqual([401, 401, 401, 429])
      expect(result.clientB).toBe(401)
    },
    { timeout: 60_000 },
  )
})
