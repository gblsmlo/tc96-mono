import { afterEach, describe, expect, mock, test } from 'bun:test'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { ApiProblemError, createQueryClient, type Problem } from '../src/features/core'
import {
  NotePage,
  NotesNotFound,
  NotesPage,
  noteQueryOptions,
  notesKeys,
  notesListQueryOptions,
} from '../src/features/notes'
import type { NoteRecord } from '../src/features/notes/api/note-record'
import { useDeleteNote, useUpdateNote } from '../src/features/notes/api/notes-mutations'
import { Route as NoteRoute } from '../src/routes/_app/$slug/notes/$id'

afterEach(cleanup)

const AUTHOR = 7
const OTHER_MEMBER = 8

// A heading, a bold run and a list: the structure AC-31 says survives a reload.
const formatted: NoteRecord['body'] = [
  { type: 'h2', children: [{ text: 'Decisões' }] },
  { type: 'p', children: [{ text: 'Ficou ' }, { text: 'combinado', bold: true }, { text: ' assim.' }] },
  {
    type: 'ul',
    children: [
      { type: 'li', children: [{ type: 'lic', children: [{ text: 'Primeiro item' }] }] },
      { type: 'li', children: [{ type: 'lic', children: [{ text: 'Segundo item' }] }] },
    ],
  },
]

const note = (fields: Partial<NoteRecord> = {}): NoteRecord => ({
  id: 1,
  ownerUserId: AUTHOR,
  title: 'Ata da reunião',
  body: formatted,
  createdAt: new Date('2026-11-01T12:00:00Z'),
  updatedAt: new Date('2026-11-01T12:00:00Z'),
  ...fields,
})

const problem = (status: number): Problem => ({ type: 'about:blank', title: 'English title', status })

function seededClient(seed: (client: QueryClient) => void) {
  const client = createQueryClient()
  client.setDefaultOptions({
    queries: { ...client.getDefaultOptions().queries, retry: false },
    mutations: { retry: false },
  })
  seed(client)
  return client
}

/** Mounts `view` at `/acme/notes/1`, under a `$slug` route like the app's. */
function renderNote(client: QueryClient, view: () => ReactNode) {
  const root = createRootRoute()
  const slug = createRoute({ getParentRoute: () => root, path: '/$slug' })
  const list = createRoute({ getParentRoute: () => slug, path: '/notes', component: () => <p>Lista de notas</p> })
  const item = createRoute({
    getParentRoute: () => slug,
    path: '/notes/$id',
    component: view,
    notFoundComponent: NotesNotFound,
  })
  const router = createRouter({
    routeTree: root.addChildren([slug.addChildren([list, item])]),
    history: createMemoryHistory({ initialEntries: ['/acme/notes/1'] }),
  })
  return render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

describe('formatting survives a reload (C149)', () => {
  test('the author reopens the note in the editor with its heading, bold run and list', async () => {
    const client = seededClient((c) => c.setQueryData(notesKeys.detail(1), note()))
    renderNote(client, () => <NotePage id={1} userId={AUTHOR} />)

    const editor = await screen.findByRole('textbox', { name: 'Conteúdo da nota' })
    expect(editor.querySelector('h2')?.textContent).toBe('Decisões')
    expect(editor.querySelector('strong')?.textContent).toBe('combinado')
    expect([...editor.querySelectorAll('ul > li')].map((item) => item.textContent)).toEqual([
      'Primeiro item',
      'Segundo item',
    ])
  })

  test('a reader sees the same structure, with no editor', async () => {
    const client = seededClient((c) => c.setQueryData(notesKeys.detail(1), note()))
    renderNote(client, () => <NotePage id={1} userId={OTHER_MEMBER} />)

    const body = await screen.findByText('Decisões')
    expect(body.tagName).toBe('H2')
    expect(screen.getByText('combinado').tagName).toBe('STRONG')
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Primeiro item', 'Segundo item'])
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  test('saving sends the title and the body the editor holds, and says so', async () => {
    const update = mock(async () => note({ title: 'Ata final' }))
    const client = seededClient((c) => c.setQueryData(notesKeys.detail(1), note()))
    renderNote(client, () => <NotePage id={1} update={update} userId={AUTHOR} />)

    fireEvent.input(await screen.findByLabelText('Título'), { target: { value: 'Ata final' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    await waitFor(() => expect(update).toHaveBeenCalledTimes(1))
    expect((update.mock.calls[0] as unknown as [{ title: string; body: unknown }])[0]).toEqual({
      title: 'Ata final',
      body: formatted,
    })
    expect(await screen.findByText('Nota salva.')).toBeTruthy()
  })

  test('a blank title is refused with the contract rule in pt-BR', async () => {
    const update = mock(async () => note())
    const client = seededClient((c) => c.setQueryData(notesKeys.detail(1), note()))
    renderNote(client, () => <NotePage id={1} update={update} userId={AUTHOR} />)

    fireEvent.input(await screen.findByLabelText('Título'), { target: { value: '   ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('Informe o título, com até 200 caracteres.')).toBeTruthy()
    expect(update).not.toHaveBeenCalled()
  })
})

describe('not found (C150)', () => {
  function renderRoute(path: string, client: QueryClient) {
    const root = createRootRoute()
    const slug = createRoute({ getParentRoute: () => root, path: '/$slug' })
    // The app's own route, placed as the generated route tree places it.
    const item = NoteRoute.update({ id: '/notes/$id', path: '/notes/$id', getParentRoute: () => slug } as never)
    const router = createRouter({
      routeTree: root.addChildren([slug.addChildren([item])]),
      context: { queryClient: client, user: { id: AUTHOR } },
      history: createMemoryHistory({ initialEntries: [path] }),
      defaultPreloadStaleTime: 0,
    })
    return render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )
  }

  test('an unknown id renders the not-found surface linking to the notes', async () => {
    const client = seededClient((c) => c.setQueryData(noteQueryOptions(999).queryKey, null))
    renderRoute('/acme/notes/999', client)

    expect(await screen.findByText('Não encontramos o que você procura.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Voltar para as notas' }).getAttribute('href')).toBe('/acme/notes')
  })

  test('an id that is not a number is the same surface, with no request', async () => {
    const client = seededClient(() => {})
    renderRoute('/acme/notes/abc', client)

    expect(await screen.findByText('Não encontramos o que você procura.')).toBeTruthy()
    expect(client.getQueryCache().getAll()).toHaveLength(0)
  })
})

describe('who changes what (C209)', () => {
  test('a member who is not the author gets no editor and no save control', async () => {
    const client = seededClient((c) => c.setQueryData(notesKeys.detail(1), note()))
    renderNote(client, () => <NotePage id={1} userId={OTHER_MEMBER} />)

    expect(await screen.findByRole('heading', { name: 'Ata da reunião' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Salvar' })).toBeNull()
    expect(screen.queryByLabelText('Título')).toBeNull()
  })

  test('a 403 to a sent change shows the permission surface', async () => {
    const update = mock(async () => {
      throw new ApiProblemError(problem(403))
    })
    const client = seededClient((c) => c.setQueryData(notesKeys.detail(1), note()))
    renderNote(client, () => <NotePage id={1} update={update} userId={AUTHOR} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('Sem permissão')).toBeTruthy()
  })

  test('the action slot renders what a later layer puts there', async () => {
    const client = seededClient((c) => c.setQueryData(notesKeys.detail(1), note()))
    renderNote(client, () => (
      <NotePage actions={<button type="button">Ação da camada</button>} id={1} userId={OTHER_MEMBER} />
    ))

    expect(await screen.findByRole('button', { name: 'Ação da camada' })).toBeTruthy()
  })
})

describe('deleting a note (C215, AC-62, AC-60)', () => {
  const confirmDelete = async () => {
    fireEvent.click(await screen.findByRole('button', { name: 'Excluir nota' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmar exclusão' }))
  }

  test('the author confirms, then lands on the notes list', async () => {
    const remove = mock(async () => {})
    const client = seededClient((c) => c.setQueryData(notesKeys.detail(1), note()))
    renderNote(client, () => <NotePage id={1} remove={remove} userId={AUTHOR} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Excluir nota' }))
    expect(await screen.findByText('Excluir esta nota?')).toBeTruthy()
    expect(remove).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar exclusão' }))

    expect(await screen.findByText('Lista de notas')).toBeTruthy()
    expect(remove).toHaveBeenCalledTimes(1)
  })

  test('declining sends nothing and stays on the note', async () => {
    const remove = mock(async () => {})
    const client = seededClient((c) => c.setQueryData(notesKeys.detail(1), note()))
    renderNote(client, () => <NotePage id={1} remove={remove} userId={AUTHOR} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Excluir nota' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Manter nota' }))

    expect(remove).not.toHaveBeenCalled()
    expect(screen.queryByText('Lista de notas')).toBeNull()
  })

  test('a member who is not the author has no "Excluir nota"', async () => {
    const client = seededClient((c) => c.setQueryData(notesKeys.detail(1), note()))
    renderNote(client, () => <NotePage id={1} userId={OTHER_MEMBER} />)

    expect(await screen.findByRole('heading', { name: 'Ata da reunião' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Excluir nota' })).toBeNull()
  })

  test('a 403 shows the permission surface', async () => {
    const remove = mock(async () => {
      throw new ApiProblemError(problem(403))
    })
    const client = seededClient((c) => c.setQueryData(notesKeys.detail(1), note()))
    renderNote(client, () => <NotePage id={1} remove={remove} userId={AUTHOR} />)

    await confirmDelete()

    expect(await screen.findByText('Sem permissão')).toBeTruthy()
  })

  test('a 500 says it could not delete and keeps the note', async () => {
    const remove = mock(async () => {
      throw new ApiProblemError(problem(500))
    })
    const client = seededClient((c) => c.setQueryData(notesKeys.detail(1), note()))
    renderNote(client, () => <NotePage id={1} remove={remove} userId={AUTHOR} />)

    await confirmDelete()

    expect(await screen.findByText('Não foi possível excluir a nota, tente de novo.')).toBeTruthy()
    expect(screen.queryByText('Lista de notas')).toBeNull()
    expect(screen.getByRole('button', { name: 'Excluir nota' })).toBeTruthy()
  })

  test('C226: a 404 shows "A nota não existe mais." and it is still there after the list refetch', async () => {
    const remove = mock(async () => {
      throw new ApiProblemError(problem(404))
    })
    const readList = mock(async () => [note()])
    const ListProbe = () => {
      useQuery({ queryKey: notesKeys.list({ limit: 20, offset: 0 }), queryFn: readList })
      return null
    }
    const client = seededClient((c) => c.setQueryData(notesKeys.detail(1), note()))
    renderNote(client, () => (
      <>
        <NotePage id={1} remove={remove} userId={AUTHOR} />
        <ListProbe />
      </>
    ))
    await waitFor(() => expect(readList).toHaveBeenCalledTimes(1))

    await confirmDelete()

    expect(await screen.findByText('A nota não existe mais.')).toBeTruthy()
    expect(readList).toHaveBeenCalledTimes(2)
    expect(screen.queryByText('Lista de notas')).toBeNull()
    expect(screen.queryByText('English title')).toBeNull()
  })

  test('a deletion invalidates the notes list and detail, and nothing else (I53)', async () => {
    const client = new QueryClient()
    client.setQueryData(notesKeys.list({ limit: 20, offset: 0 }), [note()])
    client.setQueryData(notesKeys.detail(1), note())
    client.setQueryData(['agenda', 'list', { from: 'a', to: 'b' }], [])
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    const stale = (key: readonly unknown[]) => client.getQueryState(key)?.isInvalidated
    const { result } = renderHook(() => useDeleteNote(1, async () => {}), { wrapper })

    await act(async () => {
      await result.current.mutateAsync()
    })

    expect(stale(notesKeys.detail(1))).toBe(true)
    expect(stale(notesKeys.list({ limit: 20, offset: 0 }))).toBe(true)
    expect(stale(['agenda', 'list', { from: 'a', to: 'b' }])).toBe(false)
  })
})

describe('the list', () => {
  test('lists the notes and offers the next page only after a full one', async () => {
    const full = Array.from({ length: 20 }, (_, index) => note({ id: index + 1, title: `Nota ${index + 1}` }))
    const client = seededClient((c) => c.setQueryData(notesKeys.list({ limit: 20, offset: 0 }), full))
    const root = createRootRoute()
    const slug = createRoute({ getParentRoute: () => root, path: '/$slug' })
    const list = createRoute({
      getParentRoute: () => slug,
      path: '/notes',
      component: () => <NotesPage page={1} slug="acme" />,
    })
    const router = createRouter({
      routeTree: root.addChildren([slug.addChildren([list])]),
      history: createMemoryHistory({ initialEntries: ['/acme/notes'] }),
    })
    render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )

    expect(await screen.findByRole('link', { name: 'Nota 1' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Próxima página' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Página anterior' })).toBeNull()
  })
})

describe('keys and invalidation (I38)', () => {
  test('every key is rooted at notes and holds every input', () => {
    expect(notesKeys.list({ limit: 20, offset: 40 })).toEqual(['notes', 'list', { limit: 20, offset: 40 }])
    expect(notesKeys.detail(4)).toEqual(['notes', 'detail', 4])
    expect([...notesListQueryOptions({ limit: 20, offset: 0 }).queryKey]).toEqual([
      'notes',
      'list',
      { limit: 20, offset: 0 },
    ])
    expect([...noteQueryOptions(4).queryKey]).toEqual(['notes', 'detail', 4])
  })

  test('an update refreshes the note and the lists, and nothing else', async () => {
    const client = new QueryClient()
    client.setQueryData(notesKeys.list({ limit: 20, offset: 0 }), [note()])
    client.setQueryData(notesKeys.detail(1), note())
    client.setQueryData(notesKeys.detail(2), note({ id: 2 }))
    client.setQueryData(['agenda', 'list', { from: 'a', to: 'b' }], [])
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    const stale = (key: readonly unknown[]) => client.getQueryState(key)?.isInvalidated
    const { result } = renderHook(() => useUpdateNote(1, async () => note({ title: 'Novo' })), { wrapper })

    await act(async () => {
      await result.current.mutateAsync({ title: 'Novo' })
    })

    expect((client.getQueryData(notesKeys.detail(1)) as NoteRecord).title).toBe('Novo')
    expect(stale(notesKeys.detail(1))).toBe(true)
    expect(stale(notesKeys.list({ limit: 20, offset: 0 }))).toBe(true)
    expect(stale(notesKeys.detail(2))).toBe(false)
    expect(stale(['agenda', 'list', { from: 'a', to: 'b' }])).toBe(false)
  })
})
