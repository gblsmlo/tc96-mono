import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import { createTask, getTask, listTasks, updateTask } from '../src/features/tasks/functions/tasks.server'
import { inRequest, respondIn, visitorRequest } from './start-request'

// The tasks server functions run as the server runs them: inside a request of a signed-in visitor, with the real api
// client and the api answered by a spy on fetch. API_URL comes from .env.test.

const cookie = 'better-auth.session_token=abc'
// Bun's `typeof fetch` also carries `preconnect`, which a test double does not need.
const answering = (response: () => Response) =>
  spyOn(globalThis, 'fetch').mockImplementation((async () => response()) as unknown as typeof fetch)
const asVisitor = <T>(run: () => Promise<T>) => inRequest(visitorRequest(cookie), run)

afterEach(() => {
  ;(globalThis.fetch as unknown as { mockRestore?: () => void }).mockRestore?.()
})

const task = { id: 1, title: 'Write the spec', completed: false, createdAt: new Date(), updatedAt: new Date() }
// The api's 403 Problem Details (`forbiddenProblem` of @tc96/auth-api): `reason` decides, never `detail`.
const noOrganization = () =>
  Response.json(
    {
      type: 'about:blank',
      title: 'Forbidden',
      status: 403,
      reason: 'no-organization',
      detail: 'No active organization',
    },
    { status: 403 },
  )
const failing = () =>
  Response.json({ type: 'about:blank', title: 'Internal server error', status: 500 }, { status: 500 })

describe('listTasks', () => {
  test('returns the page, and the forbidden state on a 403', async () => {
    answering(() => Response.json({ items: [task], total: 1, hasMore: false }))
    expect(await asVisitor(() => listTasks({ limit: 20, offset: 0 }))).toMatchObject({ total: 1 })
    answering(noOrganization)
    expect(await asVisitor(() => listTasks({ limit: 20, offset: 0 }))).toEqual({
      forbidden: true,
      reason: 'no-organization',
    })
  })

  test('throws any other error', async () => {
    answering(failing)
    const failure = await asVisitor(() => listTasks({ limit: 20, offset: 0 })).catch(
      (error: { status: number }) => error,
    )
    expect(failure).toMatchObject({ status: 500 })
  })
})

describe('createTask', () => {
  test('returns the created task, and the forbidden state on a 403', async () => {
    answering(() => Response.json(task, { status: 201 }))
    expect(await asVisitor(() => createTask({ title: 'Write the spec' }))).toMatchObject({ id: 1 })
    answering(noOrganization)
    expect(await asVisitor(() => createTask({ title: 'Write the spec' }))).toEqual({
      forbidden: true,
      reason: 'no-organization',
    })
  })
})

describe('getTask', () => {
  test('returns the task, null on a 404, and the forbidden state on a 403', async () => {
    answering(() => Response.json(task))
    expect(await asVisitor(() => getTask(1))).toMatchObject({ id: 1 })
    answering(() => Response.json({ type: 'about:blank', title: 'Task not found', status: 404 }, { status: 404 }))
    expect(await asVisitor(() => getTask(1))).toBeNull()
    answering(noOrganization)
    expect(await asVisitor(() => getTask(1))).toEqual({ forbidden: true, reason: 'no-organization' })
  })
})

describe('updateTask', () => {
  test("returns the task, 'not-found' on a 404, and the forbidden state on a 403", async () => {
    answering(() => Response.json({ ...task, completed: true }))
    expect(await asVisitor(() => updateTask({ id: 1, patch: { completed: true } }))).toMatchObject({ completed: true })
    answering(() => Response.json({ type: 'about:blank', title: 'Task not found', status: 404 }, { status: 404 }))
    expect(await asVisitor(() => updateTask({ id: 1, patch: { completed: true } }))).toBe('not-found')
    answering(noOrganization)
    expect(await asVisitor(() => updateTask({ id: 1, patch: { completed: true } }))).toEqual({
      forbidden: true,
      reason: 'no-organization',
    })
  })

  test('throws any other error', async () => {
    answering(failing)
    const failure = await asVisitor(() => updateTask({ id: 1, patch: { completed: true } })).catch(
      (error: { status: number }) => error,
    )
    expect(failure).toMatchObject({ status: 500 })
  })
})

describe('the renewed session cookie', () => {
  test('a tasks read that renews the session on the api hands the new cookie to the browser', async () => {
    // The api renews a session read 15 days or more after its expiry was set, on any protected route; the guard's
    // next GET /me then renews nothing, so this answer is the only one that carries the new cookie.
    const renewed = 'better-auth.session_token=abc.sig; Max-Age=2592000; Path=/; HttpOnly; SameSite=Lax'
    answering(() => {
      const response = Response.json({ items: [task], total: 1, hasMore: false })
      response.headers.append('set-cookie', renewed)
      return response
    })
    const { headers } = await respondIn(visitorRequest(cookie), () => listTasks({ limit: 20, offset: 0 }))

    expect(headers.getSetCookie()).toEqual([renewed])
  })
})
