import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import { createApiClient } from '../src/features/tasks/lib/api-client'
import { listTasks } from '../src/features/tasks/lib/tasks-requests'

// A real HTTP server in place of the api: what it receives is what the device would send.
let answer: () => Response
let received: { path: string; cookie: string | null }[] = []
const server = Bun.serve({
  port: 0,
  fetch: (request) => {
    received.push({ path: new URL(request.url).pathname, cookie: request.headers.get('cookie') })
    return answer()
  },
})
afterAll(() => server.stop(true))
beforeEach(() => {
  received = []
})

const task = {
  id: 1,
  title: 'Write report',
  completed: false,
  createdAt: '2026-12-23T12:00:00.000Z',
  updatedAt: '2026-12-23T12:00:00.000Z',
}
const query = { limit: 20, offset: 0 }

describe('listTasks', () => {
  test('sends the session cookie of the moment in each request, and gives the page', async () => {
    answer = () => Response.json({ items: [task], total: 1, hasMore: false })
    let cookie = 'better-auth.session_token=first'
    const api = createApiClient(server.url.origin, async () => cookie)

    const result = await listTasks(api, query)
    cookie = 'better-auth.session_token=second'
    await listTasks(api, query)

    expect(result).toMatchObject({ ok: true, page: { total: 1, hasMore: false, items: [{ title: 'Write report' }] } })
    expect(received).toEqual([
      { path: '/tasks', cookie: 'better-auth.session_token=first' },
      { path: '/tasks', cookie: 'better-auth.session_token=second' },
    ])
  })

  test.each([
    [401, 'signed-out'],
    [403, 'no-organization'],
    [500, 'failed'],
  ] as const)('a %i answers why there is no page: %s', async (status, failure) => {
    answer = () => Response.json({ title: 'refused' }, { status })
    expect(
      await listTasks(
        createApiClient(server.url.origin, async () => ''),
        query,
      ),
    ).toEqual({ ok: false, failure })
  })

  test('an api that cannot be reached is a failure, not a throw', async () => {
    const closed = Bun.serve({ port: 0, fetch: () => new Response() })
    const { origin } = closed.url
    await closed.stop(true)
    expect(
      await listTasks(
        createApiClient(origin, async () => ''),
        query,
      ),
    ).toEqual({ ok: false, failure: 'failed' })
  })
})
