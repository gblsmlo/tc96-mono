import type { QueryClient } from '@tanstack/react-query'
import { QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { render } from '@testing-library/react'
import type { ChecklistItemResponse, TaskResponse } from '@tc96/tasks/contract'
import type { MemberResponse } from '@tc96/workspaces/contract'
import { ApiProblemError, createQueryClient, type Problem, RouteError, RouteNotFound } from '../src/features/core'
import {
  loadTask,
  loadTasksList,
  TaskNotFound,
  TaskPage,
  type TasksApi,
  TasksApiProvider,
  TasksPage,
  tasksSearchSchema,
} from '../src/features/tasks'

export const SLUG = 'acme'
export const ME = 1
export const OTHER = 2
export const THIRD = 3

export const problem = (status: number, extra: Partial<Problem> = {}): Problem => ({
  type: 'about:blank',
  title: 'English title',
  status,
  ...extra,
})

const at = new Date('2026-10-30T12:00:00')

export const makeTask = (fields: Partial<TaskResponse> = {}): TaskResponse => ({
  id: 1,
  title: 'Enviar proposta',
  body: null,
  status: 'pending',
  priority: null,
  taskType: 'other',
  assigneeUserId: null,
  startAt: null,
  endAt: null,
  isAllDay: false,
  recurrenceFrequency: null,
  recurrenceInterval: null,
  recurrenceUntil: null,
  reminderOffsetsMinutes: [],
  dueAt: null,
  completedAt: null,
  archivedAt: null,
  visibility: 'workspace',
  createdByUserId: ME,
  createdAt: at,
  updatedAt: at,
  ...fields,
})

export const makeMember = (userId: number, name: string, archivedAt: Date | null = null): MemberResponse => ({
  id: userId * 10,
  role: 'member',
  archivedAt,
  user: { id: userId, name, email: `${name.toLowerCase()}@acme.test` },
})

export const makeItem = (id: number, title: string, completed = false, taskId = 1): ChecklistItemResponse => ({
  id,
  taskId,
  title,
  position: id,
  completedAt: completed ? at : null,
  createdAt: at,
})

export const MEMBERS = [
  makeMember(ME, 'Ana'),
  makeMember(OTHER, 'Bruno'),
  makeMember(THIRD, 'Carla', new Date('2026-10-01T00:00:00')),
]

type FakeState = {
  tasks: TaskResponse[]
  members?: MemberResponse[]
  items?: ChecklistItemResponse[]
  /** Makes the named write refuse with this problem, once (or always when `always`). */
  refuse?: { write: 'update' | 'archive' | 'addItem' | 'patchItem'; problem: Problem }
}

/** An in-memory api that behaves as the api does for what the screens ask: it keeps state, so a reload shows the save. */
export function fakeTasksApi(state: FakeState) {
  const calls = {
    list: [] as unknown[],
    get: 0,
    update: [] as unknown[],
    create: [] as unknown[],
    archive: [] as unknown[],
  }
  let nextTask = Math.max(0, ...state.tasks.map((task) => task.id)) + 1
  let nextItem = Math.max(0, ...(state.items ?? []).map((item) => item.id)) + 1
  const refuse = (write: NonNullable<FakeState['refuse']>['write']) => {
    if (state.refuse?.write === write) throw new ApiProblemError(state.refuse.problem)
  }
  const replace = (id: number, fields: Partial<TaskResponse>) => {
    const found = state.tasks.find((task) => task.id === id)
    if (!found) throw new ApiProblemError(problem(404))
    const next = { ...found, ...fields }
    state.tasks = state.tasks.map((task) => (task.id === id ? next : task))
    return next
  }

  const api: TasksApi = {
    list: async (query) => {
      calls.list.push(query)
      const items = state.tasks.filter((task) => {
        if (query.archived === 'exclude') return task.archivedAt === null
        if (query.archived === 'only') return task.archivedAt !== null
        return true
      })
      return { items: items.filter((task) => !query.status || task.status === query.status), total: items.length }
    },
    get: async (id) => {
      calls.get += 1
      return state.tasks.find((task) => task.id === id) ?? null
    },
    checklist: async (id) =>
      state.tasks.some((task) => task.id === id) ? (state.items ?? []).filter((item) => item.taskId === id) : null,
    members: async () => state.members ?? MEMBERS,
    create: async (input) => {
      calls.create.push(input)
      const created = makeTask({
        ...(input as unknown as Partial<TaskResponse>),
        id: nextTask++,
        createdByUserId: ME,
        priority: input.priority ?? null,
      })
      state.tasks = [...state.tasks, created]
      return created
    },
    update: async (id, changes) => {
      calls.update.push(changes)
      refuse('update')
      return replace(id, changes as unknown as Partial<TaskResponse>)
    },
    setArchived: async (id, archive) => {
      calls.archive.push(archive)
      refuse('archive')
      return replace(id, { archivedAt: archive ? new Date() : null })
    },
    addItem: async (id, item) => {
      refuse('addItem')
      const created = makeItem(nextItem++, item.title, false, id)
      state.items = [...(state.items ?? []), created]
      return created
    },
    patchItem: async (_id, itemId, changes) => {
      refuse('patchItem')
      const found = (state.items ?? []).find((item) => item.id === itemId)
      if (!found) throw new ApiProblemError(problem(404))
      const next = {
        ...found,
        title: changes.title ?? found.title,
        completedAt: changes.completed === undefined ? found.completedAt : changes.completed ? new Date() : null,
      }
      state.items = (state.items ?? []).map((item) => (item.id === itemId ? next : item))
      return next
    },
    removeItem: async (_id, itemId) => {
      state.items = (state.items ?? []).filter((item) => item.id !== itemId)
    },
  }
  return { api, calls, state }
}

/** A client as the app builds it, with retries off and nothing kept fresh, so a failure surfaces and a refetch shows. */
export function testQueryClient(): QueryClient {
  const client = createQueryClient()
  client.setDefaultOptions({
    queries: { ...client.getDefaultOptions().queries, retry: false, staleTime: 0 },
    mutations: { retry: false },
  })
  return client
}

/**
 * The two task routes with the same loaders, components and defaults as the app's route files, over an in-memory
 * history and the given api.
 */
export function renderTasks({
  api,
  viewerId = ME,
  path = `/${SLUG}/tasks`,
  client = testQueryClient(),
}: {
  api: TasksApi
  viewerId?: number
  path?: string
  client?: QueryClient
}) {
  const root = createRootRouteWithContext<{ queryClient: QueryClient }>()({})
  const list = createRoute({
    getParentRoute: () => root,
    path: '/$slug/tasks',
    validateSearch: tasksSearchSchema,
    loaderDeps: ({ search }) => search,
    loader: ({ context, deps }) => loadTasksList(context.queryClient, deps, api),
    component: function Tasks() {
      const { slug } = list.useParams()
      const search = list.useSearch()
      const navigate = list.useNavigate()
      return (
        <TasksPage
          onOpenTask={(task) => navigate({ to: '/$slug/tasks/$id', params: { slug, id: String(task.id) } })}
          // The harness route is not in the generated tree, so the router cannot type its search; the real route file does.
          onSearchChange={(next) => navigate({ search: next as never })}
          search={search}
          slug={slug}
        />
      )
    },
  })
  const detail = createRoute({
    getParentRoute: () => root,
    path: '/$slug/tasks/$id',
    loader: ({ context, params }) => loadTask(context.queryClient, params.id, api),
    notFoundComponent: TaskNotFound,
    component: function Task() {
      const { id, slug } = detail.useParams()
      return <TaskPage id={Number(id)} slug={slug} viewerId={viewerId} />
    },
  })
  const router = createRouter({
    routeTree: root.addChildren([list, detail]),
    context: { queryClient: client },
    history: createMemoryHistory({ initialEntries: [path] }),
    defaultPreloadStaleTime: 0,
    defaultErrorComponent: RouteError,
    defaultNotFoundComponent: RouteNotFound,
  })
  const view = render(
    <QueryClientProvider client={client}>
      <TasksApiProvider api={api}>
        <RouterProvider router={router} />
      </TasksApiProvider>
    </QueryClientProvider>,
  )
  return { ...view, router, client }
}
