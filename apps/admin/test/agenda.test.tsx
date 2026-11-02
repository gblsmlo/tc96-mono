import { afterEach, describe, expect, mock, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import type { AgendaResponse } from '@tc96/agenda/contract'
import type { ReactNode } from 'react'
import {
  agendaEntryQueryOptions,
  AgendaEntryPage,
  AgendaNotFound,
  AgendaPage,
  agendaKeys,
  agendaListQueryOptions,
  agendaWindow,
} from '../src/features/agenda'
import { useCancelAgendaEntry, useUpdateAgendaEntry } from '../src/features/agenda/api/agenda-mutations'
import {
  formatDateTime,
  fromLocalInput,
  monthOf,
  shiftMonth,
  toLocalInput,
} from '../src/features/agenda/config/calendar'
import { ApiProblemError, createQueryClient, type Problem } from '../src/features/core'
import { Route as EntryRoute } from '../src/routes/_app/$slug/agenda/$id'

afterEach(cleanup)

const ORGANIZER = 7
const OTHER_MEMBER = 8

const entry = (fields: Partial<AgendaResponse> = {}): AgendaResponse => ({
  id: 1,
  organizerUserId: ORGANIZER,
  title: 'Reunião com a equipe',
  startsAt: new Date('2026-11-12T12:00:00Z'),
  endsAt: new Date('2026-11-12T13:00:00Z'),
  isAllDay: false,
  description: 'Pauta do trimestre',
  location: 'Sala 2',
  cancelledAt: null,
  createdAt: new Date('2026-11-01T12:00:00Z'),
  updatedAt: new Date('2026-11-01T12:00:00Z'),
  ...fields,
})

const problem = (status: number, extra: Partial<Problem> = {}): Problem => ({
  type: 'about:blank',
  title: 'English title',
  status,
  ...extra,
})

/** A client as the app builds it, with the cache seeded so no server function runs, and no retry. */
function seededClient(seed: (client: QueryClient) => void) {
  const client = createQueryClient()
  client.setDefaultOptions({
    queries: { ...client.getDefaultOptions().queries, retry: false },
    mutations: { retry: false },
  })
  seed(client)
  return client
}

/** Mounts `view` at `/acme/agenda/1`, under a `$slug` route like the app's, so links and the not-found surface resolve. */
function renderEntry(client: QueryClient, view: () => ReactNode) {
  const root = createRootRoute()
  const slug = createRoute({ getParentRoute: () => root, path: '/$slug' })
  const list = createRoute({ getParentRoute: () => slug, path: '/agenda', component: () => <p>Lista da agenda</p> })
  const item = createRoute({
    getParentRoute: () => slug,
    path: '/agenda/$id',
    component: view,
    notFoundComponent: AgendaNotFound,
  })
  const router = createRouter({
    routeTree: root.addChildren([slug.addChildren([list, item])]),
    history: createMemoryHistory({ initialEntries: ['/acme/agenda/1'] }),
  })
  return render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

describe('cancel (C148)', () => {
  test('cancelling asks for confirmation, then the page says when it was cancelled', async () => {
    const cancelledAt = new Date('2026-11-05T15:30:00Z')
    const cancel = mock(async () => entry({ cancelledAt }))
    const client = seededClient((c) => c.setQueryData(agendaKeys.detail(1), entry()))
    renderEntry(client, () => <AgendaEntryPage cancel={cancel} id={1} userId={ORGANIZER} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar compromisso' }))
    expect(await screen.findByText('Cancelar este compromisso?')).toBeTruthy()
    expect(cancel).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar cancelamento' }))

    expect(await screen.findByText(`Cancelado em ${formatDateTime(cancelledAt)}`)).toBeTruthy()
    expect(cancel).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('button', { name: 'Cancelar compromisso' })).toBeNull()
  })

  test('keeping the entry sends nothing', async () => {
    const cancel = mock(async () => entry())
    const client = seededClient((c) => c.setQueryData(agendaKeys.detail(1), entry()))
    renderEntry(client, () => <AgendaEntryPage cancel={cancel} id={1} userId={ORGANIZER} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar compromisso' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Manter compromisso' }))

    await waitFor(() => expect(screen.queryByText('Cancelar este compromisso?')).toBeNull())
    expect(cancel).not.toHaveBeenCalled()
  })

  test('a cancelled entry opened later renders the entry, not the not-found surface', async () => {
    const cancelledAt = new Date('2026-11-05T15:30:00Z')
    const client = seededClient((c) => c.setQueryData(agendaKeys.detail(1), entry({ cancelledAt })))
    renderEntry(client, () => <AgendaEntryPage id={1} userId={ORGANIZER} />)

    expect(await screen.findByRole('heading', { name: 'Reunião com a equipe' })).toBeTruthy()
    expect(screen.getByText(`Cancelado em ${formatDateTime(cancelledAt)}`)).toBeTruthy()
    expect(screen.queryByText('Não encontramos o que você procura.')).toBeNull()
  })
})

describe('create and edit (AC-30)', () => {
  test('an edit sends the form as the contract reads it, with the instants in the agenda zone', async () => {
    const update = mock(async () => entry({ title: 'Reunião geral' }))
    const client = seededClient((c) => c.setQueryData(agendaKeys.detail(1), entry()))
    renderEntry(client, () => <AgendaEntryPage id={1} update={update} userId={ORGANIZER} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Editar' }))
    const title = (await screen.findByLabelText('Título')) as HTMLInputElement
    expect(title.value).toBe('Reunião com a equipe')
    expect((screen.getByLabelText('Início') as HTMLInputElement).value).toBe('2026-11-12T09:00')
    fireEvent.input(title, { target: { value: 'Reunião geral' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    await waitFor(() => expect(update).toHaveBeenCalledTimes(1))
    const sent = (update.mock.calls[0] as unknown as [Record<string, unknown>])[0]
    expect(sent).toMatchObject({
      title: 'Reunião geral',
      location: 'Sala 2',
      description: 'Pauta do trimestre',
      isAllDay: false,
    })
    expect((sent.startsAt as Date).toISOString()).toBe('2026-11-12T12:00:00.000Z')
    expect(await screen.findByRole('heading', { name: 'Reunião geral' })).toBeTruthy()
  })

  test('an end before the start shows the contract rule in pt-BR and sends nothing', async () => {
    const update = mock(async () => entry())
    const client = seededClient((c) => c.setQueryData(agendaKeys.detail(1), entry()))
    renderEntry(client, () => <AgendaEntryPage id={1} update={update} userId={ORGANIZER} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Editar' }))
    fireEvent.input(await screen.findByLabelText('Fim'), { target: { value: '2026-11-12T08:00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('O fim não pode ser antes do início.')).toBeTruthy()
    expect(update).not.toHaveBeenCalled()
  })

  test('a new entry needs a title, then it is created and the form closes', async () => {
    const create = mock(async () => entry({ id: 2, title: 'Almoço' }))
    const window = agendaWindow('2026-11', new Date('2026-11-01T12:00:00Z'))
    const client = seededClient((c) => c.setQueryData(agendaListQueryOptions(window).queryKey, [entry()]))
    const root = createRootRoute()
    const slug = createRoute({ getParentRoute: () => root, path: '/$slug' })
    const list = createRoute({
      getParentRoute: () => slug,
      path: '/agenda',
      component: () => <AgendaPage create={create} month="2026-11" onSearchChange={() => {}} slug="acme" />,
    })
    const router = createRouter({
      routeTree: root.addChildren([slug.addChildren([list])]),
      history: createMemoryHistory({ initialEntries: ['/acme/agenda'] }),
    })
    // The list refetches after the write; the server function is not under test, so the refetch answers the same list.
    client.setQueryDefaults(['agenda', 'list'], { queryFn: async () => [entry()] })
    render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )

    expect(await screen.findByText('Reunião com a equipe')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Novo compromisso' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Criar compromisso' }))
    expect(await screen.findByText('Informe o título, com até 200 caracteres.')).toBeTruthy()
    expect(create).not.toHaveBeenCalled()

    fireEvent.input(screen.getByLabelText('Título'), { target: { value: 'Almoço' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar compromisso' }))

    await waitFor(() => expect(create).toHaveBeenCalledTimes(1))
    expect((create.mock.calls[0] as unknown as [{ title: string; startsAt: Date }])[0]).toMatchObject({
      title: 'Almoço',
    })
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Criar compromisso' })).toBeNull())
  })
})

describe('not found (C150)', () => {
  function renderRoute(path: string, client: QueryClient) {
    const root = createRootRoute()
    const slug = createRoute({ getParentRoute: () => root, path: '/$slug' })
    // The app's own route, placed as the generated route tree places it.
    const item = EntryRoute.update({
      id: '/agenda/$id',
      path: '/agenda/$id',
      getParentRoute: () => slug,
    } as never)
    const router = createRouter({
      routeTree: root.addChildren([slug.addChildren([item])]),
      context: { queryClient: client, user: { id: ORGANIZER } },
      history: createMemoryHistory({ initialEntries: [path] }),
      defaultPreloadStaleTime: 0,
    })
    return render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )
  }

  test('an unknown id renders the not-found surface linking to the agenda', async () => {
    const client = seededClient((c) => c.setQueryData(agendaEntryQueryOptions(999).queryKey, null))
    renderRoute('/acme/agenda/999', client)

    expect(await screen.findByText('Não encontramos o que você procura.')).toBeTruthy()
    const back = screen.getByRole('link', { name: 'Voltar para a agenda' })
    expect(back.getAttribute('href')).toBe('/acme/agenda')
  })

  test('an id that is not a number is the same surface, with no request', async () => {
    const client = seededClient(() => {})
    renderRoute('/acme/agenda/abc', client)

    expect(await screen.findByText('Não encontramos o que você procura.')).toBeTruthy()
    expect(client.getQueryCache().getAll()).toHaveLength(0)
  })
})

describe('who changes what (C209)', () => {
  test('a member who is not the organizer reads the entry with no edit or cancel control', async () => {
    const client = seededClient((c) => c.setQueryData(agendaKeys.detail(1), entry()))
    renderEntry(client, () => <AgendaEntryPage id={1} userId={OTHER_MEMBER} />)

    expect(await screen.findByRole('heading', { name: 'Reunião com a equipe' })).toBeTruthy()
    expect(screen.getByText('Local: Sala 2')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Cancelar compromisso' })).toBeNull()
  })

  test('a 403 to a sent edit shows the permission surface', async () => {
    const update = mock(async () => {
      throw new ApiProblemError(problem(403, { type: 'urn:tc96:problem:forbidden' }))
    })
    const client = seededClient((c) => c.setQueryData(agendaKeys.detail(1), entry()))
    renderEntry(client, () => <AgendaEntryPage id={1} update={update} userId={ORGANIZER} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Editar' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('Sem permissão')).toBeTruthy()
  })

  test('a 403 to a cancel shows the permission surface', async () => {
    const cancel = mock(async () => {
      throw new ApiProblemError(problem(403))
    })
    const client = seededClient((c) => c.setQueryData(agendaKeys.detail(1), entry()))
    renderEntry(client, () => <AgendaEntryPage cancel={cancel} id={1} userId={ORGANIZER} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar compromisso' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmar cancelamento' }))

    expect(await screen.findByText('Sem permissão')).toBeTruthy()
  })
})

describe('keys and invalidation (I38)', () => {
  test('every key is rooted at agenda and holds every input', () => {
    const window = { from: '2026-11-01T03:00:00.000Z', to: '2026-12-01T02:59:59.999Z' }
    expect(agendaKeys.list(window)).toEqual(['agenda', 'list', window])
    expect(agendaKeys.detail(4)).toEqual(['agenda', 'detail', 4])
    expect([...agendaListQueryOptions(window).queryKey]).toEqual(['agenda', 'list', window])
    expect([...agendaEntryQueryOptions(4).queryKey]).toEqual(['agenda', 'detail', 4])
  })

  function seeded() {
    const client = new QueryClient()
    const window = { from: 'a', to: 'b' }
    client.setQueryData(agendaKeys.list(window), [entry()])
    client.setQueryData(agendaKeys.detail(1), entry())
    client.setQueryData(agendaKeys.detail(2), entry({ id: 2 }))
    client.setQueryData(['notes', 'list', { limit: 20, offset: 0 }], [])
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    const stale = (key: readonly unknown[]) => client.getQueryState(key)?.isInvalidated
    return { client, window, wrapper, stale }
  }

  test('an update refreshes the entry and the lists, and nothing else', async () => {
    const { client, window, wrapper, stale } = seeded()
    const { result } = renderHook(() => useUpdateAgendaEntry(1, async () => entry({ title: 'Novo' })), { wrapper })

    await act(async () => {
      await result.current.mutateAsync({ title: 'Novo' })
    })

    expect((client.getQueryData(agendaKeys.detail(1)) as AgendaResponse).title).toBe('Novo')
    expect(stale(agendaKeys.detail(1))).toBe(true)
    expect(stale(agendaKeys.list(window))).toBe(true)
    expect(stale(agendaKeys.detail(2))).toBe(false)
    expect(stale(['notes', 'list', { limit: 20, offset: 0 }])).toBe(false)
  })

  test('a cancel refreshes the entry and the lists', async () => {
    const { client, window, wrapper, stale } = seeded()
    const cancelledAt = new Date('2026-11-05T15:30:00Z')
    const { result } = renderHook(() => useCancelAgendaEntry(1, async () => entry({ cancelledAt })), { wrapper })

    await act(async () => {
      await result.current.mutateAsync()
    })

    expect((client.getQueryData(agendaKeys.detail(1)) as AgendaResponse).cancelledAt).toEqual(cancelledAt)
    expect(stale(agendaKeys.detail(1))).toBe(true)
    expect(stale(agendaKeys.list(window))).toBe(true)
    expect(stale(agendaKeys.detail(2))).toBe(false)
  })
})

describe('calendar', () => {
  test('a window is a month in the agenda zone, to its last millisecond', () => {
    expect(agendaWindow('2026-11', new Date())).toEqual({
      from: '2026-11-01T03:00:00.000Z',
      to: '2026-12-01T02:59:59.999Z',
    })
    expect(agendaWindow(undefined, new Date('2026-12-31T23:30:00-03:00')).from).toBe('2026-12-01T03:00:00.000Z')
  })

  test('months shift across a year', () => {
    expect(monthOf(new Date('2026-12-31T23:30:00-03:00'))).toBe('2026-12')
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
  })

  test('a datetime-local value round-trips through the agenda zone', () => {
    const instant = new Date(fromLocalInput('2026-11-12T09:00'))
    expect(instant.toISOString()).toBe('2026-11-12T12:00:00.000Z')
    expect(toLocalInput(instant)).toBe('2026-11-12T09:00')
  })
})
