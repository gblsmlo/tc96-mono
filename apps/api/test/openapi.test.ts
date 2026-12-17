import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { createApiApp } from '../src/app'
import { createTestDb } from '@tc96/database/testing'
import { createTestAuth, testAllowedOrigins } from './test-auth'

type Operation = { operationId?: string; security?: unknown[]; responses?: Record<string, unknown> }
type Document = { openapi: string; paths: Record<string, Record<string, Operation>> }

let db: Awaited<ReturnType<typeof createTestDb>>
beforeAll(async () => {
  db = await createTestDb()
})
afterAll(() => db.$client.close())

const app = () => createApiApp({ db, allowedOrigins: testAllowedOrigins, auth: createTestAuth(db), log: () => {} })
const get = (path: string) => app().handle(new Request(`http://localhost${path}`))
const fetchDocument = async () => (await (await get('/openapi/json')).json()) as Document

const operations = (document: Document) =>
  Object.entries(document.paths).flatMap(([path, methods]) =>
    Object.entries(methods).map(([method, operation]) => ({ route: `${method.toUpperCase()} ${path}`, operation })),
  )

describe('OpenAPI document', () => {
  test('answers the JSON document without a session', async () => {
    const res = await get('/openapi/json')
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toStartWith('application/json')
    expect((await res.json()) as Document).toHaveProperty('openapi', '3.1.2')
  })

  test('lists every documented route with its operationId, and hides Better Auth and its own routes', async () => {
    const ids = Object.fromEntries(
      operations(await fetchDocument()).map(({ route, operation }) => [route, operation.operationId]),
    )
    expect(ids).toEqual({
      'GET /health': 'getHealth',
      'GET /me': 'getMe',
      'POST /users': 'createUser',
      'GET /users': 'listUsers',
      'GET /users/{id}': 'getUser',
      'PATCH /users/{id}': 'updateUser',
      'DELETE /users/{id}': 'removeUserFromOrganization',
      'POST /tasks': 'createTask',
      'GET /tasks': 'listTasks',
      'GET /tasks/{id}': 'getTask',
      'PATCH /tasks/{id}': 'updateTask',
    })
  })

  test('documents every status of each response map, the Zod dates and the empty 204 included', async () => {
    const statuses = Object.fromEntries(
      operations(await fetchDocument()).map(({ route, operation }) => [route, Object.keys(operation.responses ?? {})]),
    )
    expect(statuses).toEqual({
      'GET /health': ['200'],
      'GET /me': ['200', '401'],
      'POST /users': ['201', '400', '401', '403', '409', '422'],
      'GET /users': ['200', '401', '403', '422'],
      'GET /users/{id}': ['200', '401', '403', '404', '422'],
      'PATCH /users/{id}': ['200', '400', '401', '403', '404', '422'],
      'DELETE /users/{id}': ['204', '401', '403', '404', '409', '422'],
      'POST /tasks': ['201', '400', '401', '403', '422'],
      'GET /tasks': ['200', '401', '403', '422'],
      'GET /tasks/{id}': ['200', '401', '403', '404', '422'],
      'PATCH /tasks/{id}': ['200', '400', '401', '403', '404', '422'],
    })
  })

  test('asks for the session cookie on every route but /health', async () => {
    for (const { route, operation } of operations(await fetchDocument()))
      expect({ route, security: operation.security }).toEqual({
        route,
        security: route === 'GET /health' ? [] : [{ sessionCookie: [] }],
      })
  })
})

describe('API reference page', () => {
  test('answers 200 in HTML without a session', async () => {
    const res = await get('/openapi')
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toStartWith('text/html')
  })
})
