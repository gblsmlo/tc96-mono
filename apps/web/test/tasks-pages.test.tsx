import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { fireEvent, render, screen } from '@testing-library/react'
import { TaskSinglePage, TasksPage } from '../src/features/tasks'
import { env } from '../src/env'

// The tasks pages rendered with Testing Library, under the StrictMode of the @tc96/test-kit preload, with the real api
// client and the api answered by a spy on fetch: a small in-memory api that keeps the tasks and records each request.
// Each test checks what the person sees: the list, the empty page, the error page, the notice of the workspace layout.

type Task = { id: number; title: string; completed: boolean; createdAt: string; updatedAt: string }
type Request = { method: string; path: string; body: unknown }

let tasks: Task[] = []
let requests: Request[] = []
let answerWith: number | undefined

const task = (id: number, title: string, completed = false): Task => ({
  id,
  title,
  completed,
  createdAt: '2026-11-28T00:00:00.000Z',
  updatedAt: '2026-11-28T00:00:00.000Z',
})

const problem = (status: number) =>
  Response.json(
    { type: 'about:blank', title: 'Problem', status },
    { status, headers: { 'content-type': 'application/problem+json' } },
  )

function fakeApi(input: RequestInfo | URL, init?: RequestInit): Response {
  const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url)
  const method = init?.method ?? 'GET'
  const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined
  requests.push({ method, path: url.pathname, body })
  if (answerWith !== undefined) return problem(answerWith)

  const id = Number(url.pathname.split('/')[2])
  if (url.pathname === '/tasks' && method === 'GET') {
    return Response.json({ items: tasks, total: tasks.length, hasMore: false })
  }
  if (url.pathname === '/tasks' && method === 'POST') {
    const created = task(tasks.length + 1, body.title)
    tasks = [...tasks, created]
    return Response.json(created, { status: 201 })
  }
  const found = tasks.find((row) => row.id === id)
  if (!found) return problem(404)
  if (method === 'PATCH') {
    const saved = { ...found, ...body }
    tasks = tasks.map((row) => (row.id === id ? saved : row))
    return Response.json(saved)
  }
  return Response.json(found)
}

beforeEach(() => {
  tasks = []
  requests = []
  answerWith = undefined
  spyOn(globalThis, 'fetch').mockImplementation((async (input: RequestInfo | URL, init?: RequestInit) =>
    fakeApi(input, init)) as unknown as typeof fetch)
  ;(window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL('http://localhost:3000/tasks')
})

afterEach(() => {
  ;(globalThis.fetch as unknown as { mockRestore?: () => void }).mockRestore?.()
})

const asked = (method: string, path: string) => requests.filter((r) => r.method === method && r.path === path)

describe('TasksPage', () => {
  test('asks the api for the first page of tasks, with the session cookie, at the api address', async () => {
    tasks = [task(1, 'Escrever a spec')]
    render(<TasksPage />)
    await screen.findByText('Escrever a spec')
    const call = (globalThis.fetch as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0]
    expect(call?.[0]).toStartWith(`${env.PUBLIC_API_URL.replace(/\/$/, '')}/tasks?`)
    expect(call?.[1]?.credentials).toBe('include')
  })

  test('shows the list and the total when the organization has tasks', async () => {
    tasks = [task(1, 'Escrever a spec'), task(2, 'Revisar o PR', true)]
    render(<TasksPage />)
    expect(await screen.findByText('Revisar o PR')).toBeDefined()
    expect(screen.getByTestId('tasks-total').textContent).toBe('2 tasks')
    expect(screen.getByRole('link', { name: 'Escrever a spec' }).getAttribute('href')).toBe('/tasks/detail?id=1')
  })

  test('shows the empty page when the organization has no task, and the list once the first one is created', async () => {
    render(<TasksPage />)
    expect(await screen.findByTestId('tasks-empty')).toBeDefined()

    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Primeira task' } })
    fireEvent.submit(screen.getByTestId('task-create-form'))

    expect(await screen.findByText('Primeira task')).toBeDefined()
    expect(asked('POST', '/tasks').map((r) => r.body)).toEqual([{ title: 'Primeira task' }])
    expect(screen.queryByTestId('tasks-empty')).toBeNull()
    expect(screen.getByText('Task criada.')).toBeDefined()
  })

  test('creating a task from the list posts a notice to the workspace layout and reloads the list', async () => {
    tasks = [task(1, 'Escrever a spec')]
    render(<TasksPage />)
    await screen.findByText('Escrever a spec')

    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Revisar o PR' } })
    fireEvent.submit(screen.getByTestId('task-create-form'))

    expect(await screen.findByText('Revisar o PR')).toBeDefined()
    expect(screen.getByRole('status').textContent).toContain('Task criada.')
  })

  test('marking a task done sends only completed, and the layout says so', async () => {
    tasks = [task(1, 'Escrever a spec')]
    render(<TasksPage />)
    await screen.findByText('Escrever a spec')

    fireEvent.click(screen.getByRole('checkbox', { name: 'Em aberto' }))

    expect(await screen.findByText('Task concluída.')).toBeDefined()
    expect(asked('PATCH', '/tasks/1').map((r) => r.body)).toEqual([{ completed: true }])
  })

  test('shows the error page with the sign-in link when there is no session', async () => {
    answerWith = 401
    render(<TasksPage />)
    expect((await screen.findByTestId('task-error')).textContent).toContain('Entre na sua conta')
    expect(screen.getByRole('link', { name: 'Entrar' }).getAttribute('href')).toBe('/sign-in')
  })

  test('shows the error page when the session has no organization', async () => {
    answerWith = 403
    render(<TasksPage />)
    expect((await screen.findByTestId('task-error')).textContent).toContain('nenhuma organização')
  })

  test('a failure of the api offers to try again, and trying again shows the list', async () => {
    answerWith = 500
    render(<TasksPage />)
    await screen.findByTestId('task-error')

    answerWith = undefined
    tasks = [task(1, 'Escrever a spec')]
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Escrever a spec')).toBeDefined()
  })
})

describe('TaskSinglePage', () => {
  const at = (search: string) =>
    (window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL(
      `http://localhost:3000/tasks/detail${search}`,
    )

  test('reads the id from the query string and shows the task, with its title as the page title', async () => {
    tasks = [task(1, 'Escrever a spec')]
    at('?id=1')
    render(<TaskSinglePage />)
    expect(await screen.findByRole('heading', { name: 'Escrever a spec' })).toBeDefined()
    expect(screen.getByTestId('task').textContent).toContain('Em aberto')
    expect(asked('GET', '/tasks/1').length).toBeGreaterThan(0)
  })

  test('marking the task done shows it done and posts a notice', async () => {
    tasks = [task(1, 'Escrever a spec')]
    at('?id=1')
    render(<TaskSinglePage />)
    await screen.findByRole('heading', { name: 'Escrever a spec' })

    fireEvent.click(screen.getByRole('checkbox', { name: 'Em aberto' }))

    expect(await screen.findByText('Task concluída.')).toBeDefined()
    expect(screen.getByTestId('task').textContent).toContain('Concluída')
  })

  test('a task that is not of the organization is the error page with the way back', async () => {
    at('?id=7')
    render(<TaskSinglePage />)
    expect((await screen.findByTestId('task-error')).textContent).toContain('não existe')
    expect(screen.getByRole('link', { name: 'Voltar para as tasks' }).getAttribute('href')).toBe('/tasks')
  })

  test('a missing or malformed id is the error page, without asking the api', async () => {
    at('?id=abc')
    render(<TaskSinglePage />)
    await screen.findByTestId('task-error')
    expect(requests).toEqual([])
  })
})
