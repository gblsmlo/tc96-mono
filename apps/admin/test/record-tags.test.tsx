import { afterEach, describe, expect, test } from 'bun:test'
import { QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { TagResponse } from '@tc96/tags/contract'
import { ApiProblemError } from '../src/features/core'
import {
  type RecordTagsApi,
  RecordTagsApiProvider,
  RecordTagsGroup,
  type RecordTagsTarget,
  tagsKeys,
} from '../src/features/tags'
import { problem, testQueryClient } from './tasks-fixtures'

afterEach(cleanup)

const TASK: RecordTagsTarget = { type: 'task', id: 1 }

const CATALOG: TagResponse[] = [
  { id: 1, name: 'Urgente', color: 'red' },
  { id: 2, name: 'Cliente', color: 'blue' },
  { id: 3, name: 'Interno', color: 'gray' },
]

/** An in-memory api: the write replaces the record's whole set and answers it, as the api does. */
function fakeTagsApi(state: { current?: TagResponse[] | null; refuse?: ReturnType<typeof problem> } = {}) {
  let current = state.current === undefined ? [] : state.current
  const calls = { set: [] as { target: RecordTagsTarget; tagIds: number[] }[] }
  const api: RecordTagsApi = {
    catalog: async () => CATALOG,
    current: async () => current,
    set: async (target, tagIds) => {
      calls.set.push({ target, tagIds })
      if (state.refuse) throw new ApiProblemError(state.refuse)
      current = CATALOG.filter((tag) => tagIds.includes(tag.id))
      return current
    },
  }
  return { api, calls }
}

function renderPicker(api: RecordTagsApi, target: RecordTagsTarget = TASK) {
  const client = testQueryClient()
  const view = render(
    <QueryClientProvider client={client}>
      <RecordTagsApiProvider api={api}>
        <RecordTagsGroup target={target} />
      </RecordTagsApiProvider>
    </QueryClientProvider>,
  )
  return { ...view, client }
}

const pick = async (name: string) => {
  const box = (await screen.findByRole('checkbox', { name })) as HTMLInputElement
  // A pick settles when the box is enabled again, with the api's answer in the cache.
  await waitFor(() => expect(box.disabled).toBe(false))
  fireEvent.click(box)
  await waitFor(() => expect((screen.getByRole('checkbox', { name }) as HTMLInputElement).checked).toBe(true))
  await waitFor(() => expect((screen.getByRole('checkbox', { name }) as HTMLInputElement).disabled).toBe(false))
}

describe('the tags picker (C157, AC-41)', () => {
  test('C157: picking two tags sends their ids, and the record shows both', async () => {
    const { api, calls } = fakeTagsApi()
    renderPicker(api)

    await pick('Urgente')
    await pick('Cliente')

    expect(calls.set).toEqual([
      { target: TASK, tagIds: [1] },
      { target: TASK, tagIds: [1, 2] },
    ])
    const applied = within(screen.getByRole('list', { name: 'Tags aplicadas' }))
    expect(applied.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Urgente', 'Cliente'])
  })

  test('C157: the note page offers no tags picker, and a document takes none either', () => {
    const { api } = fakeTagsApi()
    for (const type of ['note', 'document'] as const) {
      const { container } = renderPicker(api, { type, id: 3 })
      expect(container.textContent).toBe('')
      cleanup()
    }
  })

  test('an agenda entry takes tags too, and unticking a tag sends the set without it', async () => {
    const { api, calls } = fakeTagsApi({ current: [CATALOG[0] as TagResponse, CATALOG[1] as TagResponse] })
    renderPicker(api, { type: 'agenda_entry', id: 4 })

    const box = (await screen.findByRole('checkbox', { name: 'Urgente' })) as HTMLInputElement
    await waitFor(() => expect(box.checked).toBe(true))
    fireEvent.click(box)

    await waitFor(() => expect(calls.set).toEqual([{ target: { type: 'agenda_entry', id: 4 }, tagIds: [2] }]))
    await waitFor(() =>
      expect((screen.getByRole('checkbox', { name: 'Urgente' }) as HTMLInputElement).checked).toBe(false),
    )
  })

  test("the record's tags live under its own key, and the pick writes the api's answer there", async () => {
    const { api } = fakeTagsApi()
    const { client } = renderPicker(api)
    await pick('Interno')
    expect(tagsKeys.record(TASK)).toEqual(['tags', 'record', 'task', 1])
    expect(client.getQueryData(tagsKeys.record(TASK))).toEqual([CATALOG[2]])
  })

  test('a refusal is a pt-BR line and the boxes keep what the api holds', async () => {
    const { api } = fakeTagsApi({ refuse: problem(422) })
    renderPicker(api)

    fireEvent.click(await screen.findByRole('checkbox', { name: 'Urgente' }))

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Não foi possível aplicar essas tags. Atualize a página e tente de novo.',
    )
    expect((screen.getByRole('checkbox', { name: 'Urgente' }) as HTMLInputElement).checked).toBe(false)
  })

  test('an empty catalog points to the settings, and a failed read offers a retry', async () => {
    const empty: RecordTagsApi = { ...fakeTagsApi().api, catalog: async () => [] }
    renderPicker(empty)
    expect(await screen.findByText('O workspace ainda não tem tags. Crie uma em Configurações.')).toBeTruthy()

    cleanup()
    const failing: RecordTagsApi = {
      ...fakeTagsApi().api,
      catalog: async () => {
        throw new ApiProblemError(problem(500))
      },
    }
    renderPicker(failing)
    expect((await screen.findByRole('alert')).textContent).toBe('Não foi possível carregar as tags.')
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy()
  })
})
