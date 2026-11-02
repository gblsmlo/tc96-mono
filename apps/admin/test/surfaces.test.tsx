import { afterEach, describe, expect, test } from 'bun:test'
import { type QueryClient, QueryClientProvider, useSuspenseQuery } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  notFound,
  RouterProvider,
} from '@tanstack/react-router'
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { useLogout } from '../src/features/auth'
import {
  ApiProblemError,
  createQueryClient,
  NotFoundSurface,
  RouteError,
  RouteNotFound,
  type Problem,
} from '../src/features/core'

afterEach(cleanup)

const problem = (status: number): Problem => ({ type: 'about:blank', title: 'English title', status })

// A router as the app builds it (`getRouter`): the same error and not-found defaults and the same client defaults,
// except `retry`, which is switched off so a failing query surfaces at once.
function appRouter(loader: (queryClient: QueryClient) => Promise<unknown>, view: () => ReactNode) {
  const queryClient = createQueryClient()
  queryClient.setDefaultOptions({ queries: { ...queryClient.getDefaultOptions().queries, retry: false, staleTime: 0 } })
  const root = createRootRouteWithContext<{ queryClient: QueryClient }>()({})
  const list = createRoute({ getParentRoute: () => root, path: '/', component: () => <p>Lista de itens</p> })
  const item = createRoute({
    getParentRoute: () => root,
    path: '/item',
    loader: ({ context }) => loader(context.queryClient),
    component: view,
    // A route that has a list passes it to the surface itself.
    notFoundComponent: () => <NotFoundSurface to="/" label="Voltar para a lista" />,
  })
  const router = createRouter({
    routeTree: root.addChildren([list, item]),
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: ['/item'] }),
    defaultPreloadStaleTime: 0,
    defaultErrorComponent: RouteError,
    defaultNotFoundComponent: RouteNotFound,
  })
  return { router, queryClient }
}

function renderApp(router: ReturnType<typeof appRouter>['router'], queryClient: QueryClient) {
  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

function Item() {
  const { data } = useSuspenseQuery({ queryKey: ['item'], queryFn: async () => 'conteúdo' })
  return <p>{data}</p>
}

describe('error surface (C122)', () => {
  test('a query that fails with 500 shows the surface, and retry refetches and renders the data', async () => {
    let calls = 0
    const options = {
      queryKey: ['item'],
      queryFn: async () => {
        calls += 1
        if (calls === 1) throw new ApiProblemError(problem(500))
        return 'conteúdo'
      },
    }
    const { router, queryClient } = appRouter(
      (client) => client.ensureQueryData(options),
      () => {
        const { data } = useSuspenseQuery(options)
        return <p>{data}</p>
      },
    )
    renderApp(router, queryClient)

    expect(await screen.findByText('Não foi possível carregar')).toBeTruthy()
    expect(screen.getByText('Não foi possível concluir agora. Tente novamente.')).toBeTruthy()
    expect(screen.queryByText('English title')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(await screen.findByText('conteúdo')).toBeTruthy()
    expect(calls).toBe(2)
  })
})

describe('not-found surface (C123)', () => {
  test('a read answering 404 renders one neutral line and a link to its list', async () => {
    const { router, queryClient } = appRouter(async () => {
      throw notFound()
    }, Item)
    renderApp(router, queryClient)

    expect(await screen.findByText('Não encontramos o que você procura.')).toBeTruthy()
    const link = screen.getByRole('link', { name: 'Voltar para a lista' })
    expect(link.getAttribute('href')).toBe('/')
  })

  test('a 404 problem thrown by a query lands on the same surface', async () => {
    const { router, queryClient } = appRouter(async () => {
      throw new ApiProblemError(problem(404))
    }, Item)
    renderApp(router, queryClient)

    expect(await screen.findByText('Não encontramos o que você procura.')).toBeTruthy()
    expect(screen.queryByText('English title')).toBeNull()
  })
})

describe('permission surface (C124)', () => {
  test('a 403 problem renders the permission surface', async () => {
    const { router, queryClient } = appRouter(async () => {
      throw new ApiProblemError(problem(403))
    }, Item)
    const { container } = renderApp(router, queryClient)

    expect(await screen.findByText('Sem permissão')).toBeTruthy()
    expect(container.querySelector('[data-kind="permission"]')).not.toBeNull()
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull()
  })
})

describe('logout (I52)', () => {
  test("after logoutFn succeeds the router's QueryClient holds no query", async () => {
    const { queryClient } = appRouter(async () => null, Item)
    queryClient.setQueryData(['tasks', 'list'], [1, 2, 3])
    queryClient.setQueryData(['me'], { name: 'Ana' })
    expect(queryClient.getQueryCache().getAll()).toHaveLength(2)

    const left: string[] = []
    const { result } = renderHook(
      () =>
        useLogout({
          logout: async () => ({ redirectTo: 'http://web.test/login' }),
          navigate: (url) => left.push(url),
        }),
      { wrapper: ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider> },
    )
    await act(async () => result.current.logout())

    await waitFor(() => expect(left).toEqual(['http://web.test/login']))
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0)
  })

  test('a failed logout keeps the cache', async () => {
    const { queryClient } = appRouter(async () => null, Item)
    queryClient.setQueryData(['me'], { name: 'Ana' })
    const { result } = renderHook(
      () =>
        useLogout({
          logout: async () => {
            throw new Error('sign-out failed with 500')
          },
          navigate: () => {},
        }),
      { wrapper: ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider> },
    )
    await act(async () => result.current.logout())
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(queryClient.getQueryCache().getAll()).toHaveLength(1)
  })
})
