import { afterEach, describe, expect, test } from 'bun:test'
import { QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { RecordLinkResponse } from '@tc96/links/contract'
import { LINKABLE_TYPES } from '@tc96/records/contract/query'
import { Glob } from 'bun'
import { ApiProblemError } from '../src/features/core'
import { linkTypeLabels } from '../src/features/record-links/config/messages'
import {
  type LinkCandidate,
  type LinkTarget,
  type RecordLinksApi,
  RecordLinksApiProvider,
  RecordLinksGroup,
  recordLinksKeys,
} from '../src/features/record-links'
import { problem, testQueryClient } from './tasks-fixtures'

afterEach(cleanup)

const TASK: LinkTarget = { type: 'task', id: 1 }
const ENTRY: LinkTarget = { type: 'agenda_entry', id: 7 }

const CANDIDATES: LinkCandidate[] = [
  { type: 'task', id: 1, title: 'Enviar proposta' },
  { type: 'task', id: 2, title: 'Revisar contrato' },
  { type: 'agenda_entry', id: 7, title: 'Reunião com o cliente' },
]
const titleOf = (ref: LinkTarget) => CANDIDATES.find((c) => c.type === ref.type && c.id === ref.id)?.title ?? '?'

type StoredLink = { id: number; from: LinkTarget; to: LinkTarget }

/** An in-memory api that keeps state as the api does: one stored link shows from both of its ends. */
function fakeLinksApi(
  initial: StoredLink[] = [],
  refuse?: { on: 'create' | 'remove'; problem: ReturnType<typeof problem> },
) {
  let links = initial
  let next = Math.max(0, ...links.map((link) => link.id)) + 1
  const calls = { create: [] as unknown[], remove: [] as number[], candidates: [] as unknown[][] }
  const same = (a: LinkTarget, b: LinkTarget) => a.type === b.type && a.id === b.id

  const api: RecordLinksApi = {
    list: async (target) =>
      links
        .filter((link) => same(link.from, target) || same(link.to, target))
        .map((link): RecordLinkResponse => {
          const other = same(link.from, target) ? link.to : link.from
          return { id: link.id, other: { ...other, title: titleOf(other) } }
        }),
    create: async (input) => {
      calls.create.push(input)
      if (refuse?.on === 'create') throw new ApiProblemError(refuse.problem)
      const stored = { id: next++, from: input.from, to: input.to }
      links = [...links, stored]
      return { id: stored.id, other: { ...input.to, title: titleOf(input.to) } }
    },
    remove: async (id) => {
      calls.remove.push(id)
      if (refuse?.on === 'remove') throw new ApiProblemError(refuse.problem)
      links = links.filter((link) => link.id !== id)
    },
    candidates: async (type, search) => {
      calls.candidates.push([type, search])
      return CANDIDATES.filter((c) => c.type === type && c.title.toLowerCase().includes(search.toLowerCase()))
    },
  }
  return { api, calls }
}

/** Both ends on one page, inside a router: the task's group first, the agenda entry's second. */
function renderEnds(api: RecordLinksApi) {
  const client = testQueryClient()
  const root = createRootRoute()
  const page = createRoute({
    getParentRoute: () => root,
    path: '/$slug/tasks/$id',
    component: () => (
      <>
        <RecordLinksGroup target={TASK} />
        <RecordLinksGroup target={ENTRY} />
      </>
    ),
  })
  const agenda = createRoute({ getParentRoute: () => root, path: '/$slug/agenda/$id', component: () => null })
  const router = createRouter({
    routeTree: root.addChildren([page, agenda]),
    history: createMemoryHistory({ initialEntries: ['/acme/tasks/1'] }),
  })
  const view = render(
    <QueryClientProvider client={client}>
      <RecordLinksApiProvider api={api}>
        <RouterProvider router={router} />
      </RecordLinksApiProvider>
    </QueryClientProvider>,
  )
  return { ...view, client }
}

const ends = async () => {
  const regions = await screen.findAllByRole('region', { name: 'Vínculos' })
  return { task: regions[0] as HTMLElement, entry: regions[1] as HTMLElement }
}

describe('the links group (C158, AC-42)', () => {
  test('C158: linking a task to an agenda entry lists the entry on the task, with a link to its page, and the task on the entry', async () => {
    const { api, calls } = fakeLinksApi()
    const { client } = renderEnds(api)
    const { task, entry } = await ends()
    await waitFor(() => expect(within(task).getByText('Nenhum vínculo ainda.')).toBeTruthy())

    fireEvent.click(within(task).getByRole('button', { name: 'Vincular registro' }))
    fireEvent.change(await within(task).findByLabelText('Tipo do registro'), { target: { value: 'agenda_entry' } })
    fireEvent.click(await within(task).findByRole('button', { name: 'Vincular Reunião com o cliente' }))

    const opens = await within(task).findByRole('link', { name: 'Reunião com o cliente' })
    expect(opens.getAttribute('href')).toBe('/acme/agenda/7')
    expect(calls.create).toEqual([{ from: TASK, to: ENTRY }])

    // The entry's own list was refreshed too: the task shows there and opens the task's page.
    const back = await within(entry).findByRole('link', { name: 'Enviar proposta' })
    expect(back.getAttribute('href')).toBe('/acme/tasks/1')
    expect(client.getQueryData(recordLinksKeys.record(ENTRY))).toEqual([
      { id: 1, other: { type: 'task', id: 1, title: 'Enviar proposta' } },
    ])
  })

  test('the picker offers tasks and agenda entries, never the record itself nor what is already linked', async () => {
    const { api } = fakeLinksApi([{ id: 1, from: TASK, to: { type: 'task', id: 2 } }])
    renderEnds(api)
    const { task } = await ends()
    await within(task).findByRole('link', { name: 'Revisar contrato' })

    fireEvent.click(within(task).getByRole('button', { name: 'Vincular registro' }))
    const type = (await within(task).findByLabelText('Tipo do registro')) as HTMLSelectElement
    expect([...type.options].map((option) => option.textContent)).toEqual(['Tarefa', 'Compromisso'])

    // Both tasks of the fake are out: one is the record itself, the other is already linked.
    expect(await within(task).findByText('Nenhum registro encontrado.')).toBeTruthy()
    fireEvent.change(type, { target: { value: 'agenda_entry' } })
    expect(await within(task).findByRole('button', { name: 'Vincular Reunião com o cliente' })).toBeTruthy()
  })

  test('the picker searches by the text typed', async () => {
    const { api, calls } = fakeLinksApi()
    renderEnds(api)
    const { task } = await ends()
    fireEvent.click(within(task).getByRole('button', { name: 'Vincular registro' }))
    fireEvent.change(await within(task).findByLabelText('Buscar registro'), { target: { value: 'revisar' } })

    expect(await within(task).findByRole('button', { name: 'Vincular Revisar contrato' })).toBeTruthy()
    expect(calls.candidates).toContainEqual(['task', 'revisar'])
  })

  test('a duplicate is a pt-BR line, never the api title', async () => {
    const { api } = fakeLinksApi([], { on: 'create', problem: problem(409, { type: 'urn:tc96:problem:duplicate' }) })
    renderEnds(api)
    const { task } = await ends()
    fireEvent.click(within(task).getByRole('button', { name: 'Vincular registro' }))
    fireEvent.click(await within(task).findByRole('button', { name: 'Vincular Revisar contrato' }))

    expect((await within(task).findByRole('alert')).textContent).toBe('Esses registros já estão vinculados.')
  })

  test('a note takes no link: nothing renders', () => {
    const { api } = fakeLinksApi()
    const { container } = render(
      <QueryClientProvider client={testQueryClient()}>
        <RecordLinksApiProvider api={api}>
          <RecordLinksGroup target={{ type: 'note', id: 3 }} />
        </RecordLinksApiProvider>
      </QueryClientProvider>,
    )
    expect(container.textContent).toBe('')
  })
})

describe('removing a link (C212, AC-64) and its keys (I40)', () => {
  const linked: StoredLink[] = [{ id: 5, from: TASK, to: ENTRY }]

  test('C212: removing the link from the task empties its list, and the agenda entry no longer shows it after its keys refresh', async () => {
    const { api, calls } = fakeLinksApi(linked)
    renderEnds(api)
    const { task, entry } = await ends()
    await within(task).findByRole('link', { name: 'Reunião com o cliente' })
    await within(entry).findByRole('link', { name: 'Enviar proposta' })

    fireEvent.click(within(task).getByRole('button', { name: 'Remover vínculo com Reunião com o cliente' }))

    await waitFor(() => expect(within(task).queryByRole('link')).toBeNull())
    await waitFor(() => expect(within(entry).queryByRole('link')).toBeNull())
    expect(calls.remove).toEqual([5])
    expect(within(task).getByText('Nenhum vínculo ainda.')).toBeTruthy()
    expect(within(entry).getByText('Nenhum vínculo ainda.')).toBeTruthy()
  })

  test('I40: creating and removing a link invalidate both ends\' ["record-links", ...] and no other record\'s', async () => {
    const { api } = fakeLinksApi([{ id: 9, from: { type: 'task', id: 2 }, to: { type: 'task', id: 3 } }])
    const { client } = renderEnds(api)
    const { task } = await ends()
    client.setQueryData(['record-links', 'task', 2], [])
    expect(recordLinksKeys.record(TASK)).toEqual(['record-links', 'task', 1])

    fireEvent.click(within(task).getByRole('button', { name: 'Vincular registro' }))
    fireEvent.click(await within(task).findByRole('button', { name: 'Vincular Revisar contrato' }))

    // The new link's other end is task 2: its key was invalidated along with the group's own.
    await waitFor(() => expect(client.getQueryState(['record-links', 'task', 2])?.isInvalidated).toBe(true))
    expect(client.getQueryState(['record-links', 'task', 3])).toBeUndefined()
  })

  test('a refused removal is a pt-BR line and the link stays', async () => {
    const { api } = fakeLinksApi(linked, { on: 'remove', problem: problem(404) })
    renderEnds(api)
    const { task } = await ends()
    await within(task).findByRole('link', { name: 'Reunião com o cliente' })

    fireEvent.click(within(task).getByRole('button', { name: 'Remover vínculo com Reunião com o cliente' }))

    expect((await within(task).findByRole('alert')).textContent).toBe(
      'O registro ou o vínculo não existe mais, ou você não tem acesso a ele.',
    )
  })
})

describe('the types come from the registry (C225, AC-42)', () => {
  test('C225: the picker offers one type per LINKABLE_TYPES entry with its pt-BR label, and a candidate list per type', async () => {
    const { api, calls } = fakeLinksApi()
    renderEnds(api)
    const { task } = await ends()
    fireEvent.click(within(task).getByRole('button', { name: 'Vincular registro' }))
    const type = (await within(task).findByLabelText('Tipo do registro')) as HTMLSelectElement

    expect([...type.options].map((option) => option.value)).toEqual([...LINKABLE_TYPES])
    expect([...type.options].map((option) => option.textContent)).toEqual(LINKABLE_TYPES.map((t) => linkTypeLabels[t]))
    expect(Object.keys(linkTypeLabels).sort()).toEqual([...LINKABLE_TYPES].sort())

    for (const value of LINKABLE_TYPES) {
      fireEvent.change(type, { target: { value } })
      await waitFor(() => expect(calls.candidates.some(([asked]) => asked === value)).toBe(true))
    }
    // A candidate of each type is offered under its own type's list.
    fireEvent.change(type, { target: { value: LINKABLE_TYPES[1] } })
    expect(await within(task).findByRole('button', { name: 'Vincular Reunião com o cliente' })).toBeTruthy()
    fireEvent.change(type, { target: { value: LINKABLE_TYPES[0] } })
    expect(await within(task).findByRole('button', { name: 'Vincular Revisar contrato' })).toBeTruthy()
  })

  test('no file of the links feature holds a literal task or agenda_entry', async () => {
    const dir = `${import.meta.dir}/../src/features/record-links`
    const offenders: string[] = []
    for (const file of await Array.fromAsync(new Glob('**/*.{ts,tsx}').scan(dir))) {
      const source = await Bun.file(`${dir}/${file}`).text()
      if (/['"`](task|agenda_entry)['"`]/.test(source)) offenders.push(file)
    }
    expect(offenders).toEqual([])
  })
})
