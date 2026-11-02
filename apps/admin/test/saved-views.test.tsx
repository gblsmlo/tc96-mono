import { afterEach, describe, expect, test } from 'bun:test'
import { type QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { AgendaResponse } from '@tc96/agenda/contract'
import type { SavedViewResponse } from '@tc96/saved-views/contract'
import { createSavedViewInput, readConfiguration, type SavedViewConfiguration } from '@tc96/saved-views/contract/query'
import type { TagResponse } from '@tc96/tags/contract'
import { AgendaPage, agendaKeys, agendaListQueryOptions, agendaSearch, agendaWindow } from '../src/features/agenda'
import { agendaSavedView } from '../src/features/agenda/route/saved-view'
import { createQueryClient } from '../src/features/core'
import { NOTES_PAGE_SIZE, NotesPage, notesKeys } from '../src/features/notes'
import { notesSavedView } from '../src/features/notes/route/saved-view'
import { SavedViewsApiProvider, savedViewsKeys } from '../src/features/saved-views'
import { tagsKeys } from '../src/features/tags'
import { tasksSavedView, tasksSearchSchema } from '../src/features/tasks'
import { fakeSavedViewsApi, fakeTasksApi, makeTask, problem, renderTasks, SLUG } from './tasks-fixtures'

afterEach(cleanup)

const CATALOG: TagResponse[] = [
  { id: 1, name: 'Urgente', color: 'red' },
  { id: 2, name: 'Cliente', color: 'blue' },
]

const change = (element: HTMLElement, value: string) => fireEvent.change(element, { target: { value } })
const control = (label: string) => screen.findByLabelText(label) as Promise<HTMLSelectElement & HTMLInputElement>
const optionLabels = (select: HTMLElement) => [...(select as HTMLSelectElement).options].map((option) => option.text)
const searchOf = (router: { state: { location: { search: unknown } } }) =>
  router.state.location.search as Record<string, unknown>
const taskTitles = () => screen.queryAllByRole('link').map((link) => link.textContent)

const TASKS = [
  makeTask({ id: 1, title: 'Enviar proposta' }),
  makeTask({ id: 2, title: 'Revisar contrato' }),
  makeTask({ id: 3, title: 'Arquivar pasta' }),
]
const TAGGED = { 1: [1], 2: [2] }

const view = (fields: Partial<SavedViewResponse> & Pick<SavedViewResponse, 'id' | 'name'>): SavedViewResponse => ({
  collection: 'task',
  configuration: { filters: {}, sort: null, layout: 'list' },
  ...fields,
})

/** Saves the list on screen under `name`, through the picker's own buttons. */
async function saveView(name: string) {
  fireEvent.click(await screen.findByRole('button', { name: 'Salvar visão' }))
  change(await control('Nome da visão'), name)
  fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
  await waitFor(() => expect(optionLabels(screen.getByLabelText('Visões salvas'))).toContain(name))
}

describe('the tag filter on the task list (C159, AC-41)', () => {
  test('C159: choosing "Urgente" sets ?tag= and lists only the tasks carrying it; clearing it lists all', async () => {
    const fake = fakeTasksApi({ tasks: TASKS, taggedWith: TAGGED })
    const { router } = renderTasks({ api: fake.api, tags: CATALOG })

    await waitFor(() => expect(taskTitles()).toEqual(['Enviar proposta', 'Revisar contrato', 'Arquivar pasta']))
    const filter = await control('Filtrar por tag')
    expect(optionLabels(filter)).toEqual(['Todas', 'Urgente', 'Cliente'])

    change(filter, '1')
    await waitFor(() => expect(taskTitles()).toEqual(['Enviar proposta']))
    expect(searchOf(router).tag).toBe(1)
    expect(fake.calls.list.at(-1)).toMatchObject({ tag: 1, offset: 0 })

    change(await control('Filtrar por tag'), '')
    await waitFor(() => expect(taskTitles()).toEqual(['Enviar proposta', 'Revisar contrato', 'Arquivar pasta']))
    expect(searchOf(router).tag).toBeUndefined()
  })

  test('a tag in the URL is the filter on first render, and a hand-edited one is ignored', async () => {
    const fake = fakeTasksApi({ tasks: TASKS, taggedWith: TAGGED })
    renderTasks({ api: fake.api, tags: CATALOG, path: `/${SLUG}/tasks?tag=2` })
    await waitFor(() => expect(taskTitles()).toEqual(['Revisar contrato']))
    expect(((await control('Filtrar por tag')) as HTMLSelectElement).value).toBe('2')
    cleanup()

    const other = fakeTasksApi({ tasks: TASKS, taggedWith: TAGGED })
    renderTasks({ api: other.api, tags: CATALOG, path: `/${SLUG}/tasks?tag=abc` })
    await waitFor(() => expect(taskTitles()).toHaveLength(3))
  })
})

describe('the tag filter on the agenda (C159, AC-41)', () => {
  const entry = (id: number, title: string): AgendaResponse => ({
    id,
    organizerUserId: 1,
    title,
    startsAt: new Date('2026-11-12T12:00:00Z'),
    endsAt: new Date('2026-11-12T13:00:00Z'),
    isAllDay: false,
    description: null,
    location: null,
    cancelledAt: null,
    createdAt: new Date('2026-11-01T12:00:00Z'),
    updatedAt: new Date('2026-11-01T12:00:00Z'),
  })
  const window = agendaWindow('2026-11', new Date('2026-11-01T12:00:00Z'))

  // The cache is seeded per filter, so no server function runs: the page shows the list of the key it asks for, and a
  // list is only there for the key with the tag in it.
  function renderAgenda(savedViews = fakeSavedViewsApi().api) {
    const client = createQueryClient()
    client.setDefaultOptions({ queries: { ...client.getDefaultOptions().queries, retry: false } })
    client.setQueryData(tagsKeys.list(), CATALOG)
    client.setQueryData(agendaListQueryOptions(window).queryKey, [entry(1, 'Reunião'), entry(2, 'Almoço')])
    client.setQueryData(agendaListQueryOptions(window, 1).queryKey, [entry(1, 'Reunião')])
    const root = createRootRoute()
    const list = createRoute({
      getParentRoute: () => root,
      path: '/$slug/agenda',
      validateSearch: agendaSearch,
      component: function Agenda() {
        const { slug } = list.useParams()
        const { month, tag } = list.useSearch()
        const navigate = list.useNavigate()
        return (
          <AgendaPage
            month={month}
            onSearchChange={(next) => navigate({ search: next as never })}
            slug={slug}
            tag={tag}
          />
        )
      },
    })
    const router = createRouter({
      routeTree: root.addChildren([list]),
      history: createMemoryHistory({ initialEntries: [`/${SLUG}/agenda?month=2026-11`] }),
    })
    render(
      <QueryClientProvider client={client}>
        <SavedViewsApiProvider api={savedViews}>
          <RouterProvider router={router} />
        </SavedViewsApiProvider>
      </QueryClientProvider>,
    )
    return { router, client }
  }

  test('C159: choosing "Urgente" sets ?tag= and lists only the entries carrying it; clearing it lists all', async () => {
    const { router } = renderAgenda()
    expect(await screen.findByRole('link', { name: 'Almoço' })).toBeTruthy()

    change(await control('Filtrar por tag'), '1')
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Almoço' })).toBeNull())
    expect(screen.getByRole('link', { name: 'Reunião' })).toBeTruthy()
    expect(searchOf(router)).toMatchObject({ month: '2026-11', tag: 1 })

    // Moving to the next month keeps the tag.
    const next = screen.getByRole('link', { name: 'Próximo mês' })
    expect(next.getAttribute('href')).toContain('tag=1')

    change(await control('Filtrar por tag'), '')
    expect(await screen.findByRole('link', { name: 'Almoço' })).toBeTruthy()
    expect(searchOf(router).tag).toBeUndefined()
  })

  test('the list asks for the tag: it is in the key, and only when it is set', () => {
    expect([...agendaListQueryOptions(window).queryKey]).toEqual(['agenda', 'list', window])
    expect([...agendaListQueryOptions(window, 3).queryKey]).toEqual(['agenda', 'list', { ...window, tag: 3 }])
    expect([...agendaKeys.list({ ...window, tag: 3 })]).toEqual(['agenda', 'list', { ...window, tag: 3 }])
  })

  test('C160: a view saved on the tasks does not show in the agenda picker', async () => {
    const { api } = fakeSavedViewsApi([view({ id: 1, name: 'Minhas urgentes' })])
    renderAgenda(api)
    expect(optionLabels(await control('Visões salvas'))).toEqual(['Nenhuma visão escolhida'])
  })

  test('a view saved on the agenda keeps its tag, and picking it filters the month by it', async () => {
    const { api } = fakeSavedViewsApi([
      view({
        id: 4,
        name: 'Clientes',
        collection: 'agenda_entry',
        configuration: { filters: { tagIds: [1] }, sort: null, layout: 'list' },
      }),
    ])
    const { router } = renderAgenda(api)
    await waitFor(() => expect(optionLabels(screen.getByLabelText('Visões salvas'))).toContain('Clientes'))
    change(screen.getByLabelText('Visões salvas'), '4')
    await waitFor(() => expect(searchOf(router)).toMatchObject({ month: '2026-11', tag: 1 }))
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Almoço' })).toBeNull())
  })
})

describe('saved views on the task list (C160, AC-43)', () => {
  test('C160: "Minhas urgentes" with a tag filter, sort by deadline and the board restores the same search and layout', async () => {
    const views = fakeSavedViewsApi()
    const fake = fakeTasksApi({ tasks: TASKS, taggedWith: TAGGED })
    const first = renderTasks({ api: fake.api, tags: CATALOG, savedViews: views.api })

    change(await control('Filtrar por tag'), '1')
    change(await control('Ordenar por'), 'dueAt')
    change(await control('Exibir como'), 'board')
    await waitFor(() => expect(screen.getByRole('region', { name: 'Pendente' })).toBeTruthy())
    await saveView('Minhas urgentes')

    expect(views.calls.create).toEqual([
      {
        name: 'Minhas urgentes',
        collection: 'task',
        configuration: { filters: { tagIds: [1] }, sort: { field: 'dueAt', direction: 'asc' }, layout: 'board' },
      },
    ])
    first.unmount()

    // Another visit: the list is the default one, and picking the view brings the saved one back.
    const second = renderTasks({ api: fake.api, tags: CATALOG, savedViews: views.api })
    await waitFor(() => expect(taskTitles()).toHaveLength(3))
    expect(searchOf(second.router)).toMatchObject({ layout: 'list' })
    expect(searchOf(second.router).tag).toBeUndefined()

    await waitFor(() => expect(optionLabels(screen.getByLabelText('Visões salvas'))).toContain('Minhas urgentes'))
    change(screen.getByLabelText('Visões salvas'), '1')

    await waitFor(() => expect(searchOf(second.router)).toMatchObject({ tag: 1, sort: 'dueAt', layout: 'board' }))
    await waitFor(() => expect(taskTitles()).toEqual(['Enviar proposta']))
    expect(screen.getByRole('region', { name: 'Pendente' })).toBeTruthy()
    expect(((await control('Filtrar por tag')) as HTMLSelectElement).value).toBe('1')
    expect(((await control('Ordenar por')) as HTMLSelectElement).value).toBe('dueAt')
    expect(((await control('Exibir como')) as HTMLSelectElement).value).toBe('board')
  })

  test('applying a view clears the filters it leaves out and goes back to the first page', async () => {
    const views = fakeSavedViewsApi([view({ id: 1, name: 'Tudo' })])
    const fake = fakeTasksApi({ tasks: TASKS, taggedWith: TAGGED })
    const { router } = renderTasks({
      api: fake.api,
      tags: CATALOG,
      savedViews: views.api,
      path: `/${SLUG}/tasks?tag=2&status=pending&offset=25&archived=all`,
    })
    await waitFor(() => expect(optionLabels(screen.getByLabelText('Visões salvas'))).toContain('Tudo'))
    change(screen.getByLabelText('Visões salvas'), '1')
    await waitFor(() => expect(searchOf(router).tag).toBeUndefined())
    expect(searchOf(router)).toMatchObject({ offset: 0, archived: 'exclude', layout: 'list' })
    expect(searchOf(router).status).toBeUndefined()
  })

  test('C227: applying a view whose tag was deleted leaves no ?tag=, shows "Todas" and lists what its other filters match', async () => {
    const GONE = 9
    const views = fakeSavedViewsApi([
      view({ id: 1, name: 'Tag apagada', configuration: { filters: { tagIds: [GONE] }, sort: null, layout: 'list' } }),
    ])
    const fake = fakeTasksApi({ tasks: TASKS, taggedWith: TAGGED })
    const { router } = renderTasks({
      api: fake.api,
      tags: CATALOG,
      savedViews: views.api,
      path: `/${SLUG}/tasks?tag=2`,
    })
    await waitFor(() => expect(optionLabels(screen.getByLabelText('Visões salvas'))).toContain('Tag apagada'))
    await waitFor(() => expect(taskTitles()).toEqual(['Revisar contrato']))

    change(screen.getByLabelText('Visões salvas'), '1')

    await waitFor(() => expect(searchOf(router).tag).toBeUndefined())
    expect('tag' in searchOf(router)).toBe(false)
    const filter = (await control('Filtrar por tag')) as HTMLSelectElement
    expect(filter.value).toBe('')
    expect(filter.options[filter.selectedIndex]?.text).toBe('Todas')
    await waitFor(() => expect(taskTitles()).toHaveLength(3))
    expect(fake.calls.list.some((call) => (call as { tag?: number }).tag === GONE)).toBe(false)
  })

  test('a name that is empty is refused in pt-BR before any request', async () => {
    const views = fakeSavedViewsApi()
    renderTasks({ api: fakeTasksApi({ tasks: TASKS }).api, savedViews: views.api })
    fireEvent.click(await screen.findByRole('button', { name: 'Salvar visão' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText('Informe um nome de até 60 caracteres.')).toBeTruthy()
    expect(views.calls.create).toHaveLength(0)
  })

  test('a name the member already uses is refused with a pt-BR line, and nothing is added', async () => {
    const views = fakeSavedViewsApi([view({ id: 1, name: 'Minhas urgentes' })])
    renderTasks({ api: fakeTasksApi({ tasks: TASKS }).api, savedViews: views.api })
    fireEvent.click(await screen.findByRole('button', { name: 'Salvar visão' }))
    change(await control('Nome da visão'), 'Minhas urgentes')
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText('Você já tem uma visão com esse nome.')).toBeTruthy()
    expect(optionLabels(screen.getByLabelText('Visões salvas'))).toEqual(['Nenhuma visão escolhida', 'Minhas urgentes'])
  })
})

describe('rename and delete (C213, AC-65)', () => {
  const urgent = () => view({ id: 1, name: 'Minhas urgentes' })

  test('C213: renaming "Minhas urgentes" to "Urgentes" shows the new name in the picker; deleting it removes it', async () => {
    const views = fakeSavedViewsApi([urgent()])
    renderTasks({ api: fakeTasksApi({ tasks: TASKS }).api, savedViews: views.api })
    await waitFor(() => expect(optionLabels(screen.getByLabelText('Visões salvas'))).toContain('Minhas urgentes'))
    change(screen.getByLabelText('Visões salvas'), '1')

    fireEvent.click(screen.getByRole('button', { name: 'Renomear visão' }))
    expect(((await control('Nome da visão')) as HTMLInputElement).value).toBe('Minhas urgentes')
    change(await control('Nome da visão'), 'Urgentes')
    fireEvent.click(screen.getByRole('button', { name: 'Renomear' }))

    await waitFor(() =>
      expect(optionLabels(screen.getByLabelText('Visões salvas'))).toEqual(['Nenhuma visão escolhida', 'Urgentes']),
    )
    expect(views.calls.rename).toEqual([{ id: 1, name: 'Urgentes' }])
    expect(((await control('Visões salvas')) as HTMLSelectElement).value).toBe('1')

    fireEvent.click(screen.getByRole('button', { name: 'Excluir visão' }))
    expect(screen.getByText('Excluir a visão "Urgentes"?')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }))

    await waitFor(() =>
      expect(optionLabels(screen.getByLabelText('Visões salvas'))).toEqual(['Nenhuma visão escolhida']),
    )
    expect(views.calls.remove).toEqual([1])
    expect(screen.queryByRole('button', { name: 'Renomear visão' })).toBeNull()
  })

  test('C213: a 409 on rename shows a pt-BR message and keeps the name', async () => {
    const views = fakeSavedViewsApi([urgent(), view({ id: 2, name: 'Clientes' })], {
      write: 'rename',
      problem: problem(409),
    })
    renderTasks({ api: fakeTasksApi({ tasks: TASKS }).api, savedViews: views.api })
    await waitFor(() => expect(optionLabels(screen.getByLabelText('Visões salvas'))).toContain('Clientes'))
    change(screen.getByLabelText('Visões salvas'), '1')

    fireEvent.click(screen.getByRole('button', { name: 'Renomear visão' }))
    change(await control('Nome da visão'), 'Clientes')
    fireEvent.click(screen.getByRole('button', { name: 'Renomear' }))

    expect(await screen.findByText('Você já tem uma visão com esse nome.')).toBeTruthy()
    expect(optionLabels(screen.getByLabelText('Visões salvas'))).toContain('Minhas urgentes')
  })

  test('deleting a view that is already gone shows a pt-BR line and the picker reads the api again', async () => {
    const views = fakeSavedViewsApi([urgent()], { write: 'remove', problem: problem(404) })
    renderTasks({ api: fakeTasksApi({ tasks: TASKS }).api, savedViews: views.api })
    await waitFor(() => expect(optionLabels(screen.getByLabelText('Visões salvas'))).toContain('Minhas urgentes'))
    change(screen.getByLabelText('Visões salvas'), '1')
    fireEvent.click(screen.getByRole('button', { name: 'Excluir visão' }))
    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }))
    expect(await screen.findByText('Essa visão não existe mais.')).toBeTruthy()
  })
})

describe('the views keys (I41)', () => {
  test('I41: keys are [saved-views, collection]', () => {
    expect([...savedViewsKeys.all]).toEqual(['saved-views'])
    expect([...savedViewsKeys.list('task')]).toEqual(['saved-views', 'task'])
    expect([...savedViewsKeys.list('agenda_entry')]).toEqual(['saved-views', 'agenda_entry'])
    expect([...savedViewsKeys.list('note')]).toEqual(['saved-views', 'note'])
  })

  test('I41: save, rename and delete refresh the collection they touched and no other', async () => {
    const views = fakeSavedViewsApi()
    const client: QueryClient = createQueryClient()
    client.setDefaultOptions({ queries: { ...client.getDefaultOptions().queries, retry: false, staleTime: 0 } })
    // Another collection's list is cached and stays as it is.
    client.setQueryData(savedViewsKeys.list('agenda_entry'), [])
    renderTasks({ api: fakeTasksApi({ tasks: TASKS }).api, savedViews: views.api, client })

    await waitFor(() => expect(views.calls.list).toEqual(['task']))
    await saveView('Minhas urgentes')
    expect(views.calls.list.filter((collection) => collection === 'task').length).toBeGreaterThanOrEqual(2)

    change(screen.getByLabelText('Visões salvas'), '1')
    fireEvent.click(screen.getByRole('button', { name: 'Renomear visão' }))
    change(await control('Nome da visão'), 'Urgentes')
    fireEvent.click(screen.getByRole('button', { name: 'Renomear' }))
    await waitFor(() => expect(optionLabels(screen.getByLabelText('Visões salvas'))).toContain('Urgentes'))

    fireEvent.click(screen.getByRole('button', { name: 'Excluir visão' }))
    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }))
    await waitFor(() =>
      expect(optionLabels(screen.getByLabelText('Visões salvas'))).toEqual(['Nenhuma visão escolhida']),
    )

    expect(views.calls.list.every((collection) => collection === 'task')).toBe(true)
    expect(client.getQueryState(savedViewsKeys.list('agenda_entry'))?.isInvalidated).toBe(false)
  })
})

describe('the mapping between search params and a stored configuration (AC-43)', () => {
  const search = tasksSearchSchema.parse({
    tag: 3,
    status: 'in_progress',
    q: 'proposta',
    sort: '-dueAt',
    layout: 'board',
    offset: 50,
  })

  test('the tasks list keeps its filters, sort and layout, and leaves the page and the archived toggle out', () => {
    expect(tasksSavedView.toConfiguration({ ...search, archived: 'all' })).toEqual({
      filters: { status: 'in_progress', tagIds: [3], search: 'proposta' },
      sort: { field: 'dueAt', direction: 'desc' },
      layout: 'board',
    })
  })

  test('applying and saving again gives the same configuration', () => {
    const configuration = tasksSavedView.toConfiguration(search)
    const applied = tasksSavedView.toSearch(configuration, tasksSearchSchema.parse({}))
    expect(applied).toMatchObject({
      tag: 3,
      status: 'in_progress',
      q: 'proposta',
      sort: '-dueAt',
      layout: 'board',
      offset: 0,
    })
    expect(tasksSavedView.toConfiguration(applied)).toEqual(configuration)
  })

  test('a stored tag that is not in the catalog is cleared, and kept while there is no catalog to say (C227)', () => {
    const stored: SavedViewConfiguration = { filters: { tagIds: [9] }, sort: null, layout: 'list' }
    const empty = tasksSearchSchema.parse({})
    expect(tasksSavedView.toSearch(stored, empty, [1, 2]).tag).toBeUndefined()
    expect(tasksSavedView.toSearch(stored, empty, [1, 9]).tag).toBe(9)
    expect(tasksSavedView.toSearch(stored, empty).tag).toBe(9)
    expect(agendaSavedView.toSearch(stored, { month: '2026-11' }, [1, 2]).tag).toBeUndefined()
    expect(agendaSavedView.toSearch(stored, { month: '2026-11' }, [9]).tag).toBe(9)
  })

  test('a stored sort or layout the list does not know falls back to the default one', () => {
    const configuration = readConfiguration(
      { filters: {}, sort: { field: 'startsAt', direction: 'asc' }, layout: 'gantt' },
      'task',
    )
    expect(tasksSavedView.toSearch(configuration, tasksSearchSchema.parse({}))).toMatchObject({ layout: 'list' })
    expect(tasksSavedView.toSearch(configuration, tasksSearchSchema.parse({})).sort).toBeUndefined()
  })

  test('the agenda stores its tag only, and applying a view keeps the month', () => {
    expect(agendaSavedView.toConfiguration({ month: '2026-11', tag: 2 })).toEqual({
      filters: { tagIds: [2] },
      sort: null,
      layout: 'list',
    })
    expect(agendaSavedView.toConfiguration({})).toEqual({ filters: {}, sort: null, layout: 'list' })
    expect(
      agendaSavedView.toSearch({ filters: { tagIds: [2] }, sort: null, layout: 'list' }, { month: '2026-11' }),
    ).toEqual({
      month: '2026-11',
      tag: 2,
    })
  })

  test('the notes list has no filter, and a view of it opens the first page', () => {
    expect(notesSavedView.toConfiguration()).toEqual({
      filters: {},
      sort: { field: 'updatedAt', direction: 'desc' },
      layout: 'list',
    })
    expect(notesSavedView.toSearch()).toEqual({ page: 1 })
  })

  test('every configuration a screen saves passes the contract the api validates with', () => {
    const configurations = [
      ['task', tasksSavedView.toConfiguration(search)],
      ['task', tasksSavedView.toConfiguration(tasksSearchSchema.parse({}))],
      ['agenda_entry', agendaSavedView.toConfiguration({ tag: 2 })],
      ['agenda_entry', agendaSavedView.toConfiguration({})],
      ['note', notesSavedView.toConfiguration()],
    ] as const
    for (const [collection, configuration] of configurations) {
      expect(createSavedViewInput.safeParse({ name: 'Visão', collection, configuration }).success).toBe(true)
    }
  })
})

describe('the notes list (AC-41, AC-43)', () => {
  test('has a views picker and no tag filter', async () => {
    const client = createQueryClient()
    client.setDefaultOptions({ queries: { ...client.getDefaultOptions().queries, retry: false } })
    client.setQueryData(notesKeys.list({ limit: NOTES_PAGE_SIZE, offset: 0 }), [])
    const views = fakeSavedViewsApi([view({ id: 9, name: 'Recentes', collection: 'note' })])
    const root = createRootRoute()
    const list = createRoute({
      getParentRoute: () => root,
      path: '/$slug/notes',
      component: () => <NotesPage page={1} slug={SLUG} />,
    })
    const router = createRouter({
      routeTree: root.addChildren([list]),
      history: createMemoryHistory({ initialEntries: [`/${SLUG}/notes`] }),
    })
    render(
      <QueryClientProvider client={client}>
        <SavedViewsApiProvider api={views.api}>
          <RouterProvider router={router} />
        </SavedViewsApiProvider>
      </QueryClientProvider>,
    )

    await waitFor(() =>
      expect(optionLabels(screen.getByLabelText('Visões salvas'))).toEqual(['Nenhuma visão escolhida', 'Recentes']),
    )
    expect(views.calls.list).toEqual(['note'])
    expect(screen.queryByLabelText('Filtrar por tag')).toBeNull()
    expect(within(document.body).queryByText('Urgente')).toBeNull()
  })
})
