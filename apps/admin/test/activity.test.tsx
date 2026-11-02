import { afterEach, describe, expect, test } from 'bun:test'
import { QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react'
import type { ActivityEventResponse } from '@tc96/activity/contract'
import type { ReactNode } from 'react'
import { ApiProblemError } from '../src/features/core'
import {
  type ActivityApi,
  ActivityApiProvider,
  activityKeys,
  ActivityRecordGroup,
  type ActivityTarget,
} from '../src/features/activity'
import { TasksApiProvider } from '../src/features/tasks'
import { useUpdateTask } from '../src/features/tasks/api/use-task-mutations'
import { fakeTasksApi, makeTask, problem, testQueryClient } from './tasks-fixtures'

afterEach(cleanup)

const TASK: ActivityTarget = { type: 'task', id: 1 }

// 12:00 in Brasília (UTC-3) is 15:00Z.
const makeEvent = (fields: Partial<ActivityEventResponse> = {}): ActivityEventResponse => ({
  id: 1,
  at: new Date('2026-10-30T15:00:00Z'),
  action: 'updated',
  actor: { id: 1, name: 'Ana' },
  changes: [],
  documentName: null,
  ...fields,
})

const fakeActivityApi = (events: ActivityEventResponse[] | null | 'fail') => {
  const calls: ActivityTarget[] = []
  const api: ActivityApi = {
    list: async (target) => {
      calls.push(target)
      if (events === 'fail') throw new ApiProblemError(problem(500))
      return events
    },
  }
  return { api, calls }
}

function renderTrail(api: ActivityApi, target: ActivityTarget = TASK) {
  const client = testQueryClient()
  const view = render(
    <QueryClientProvider client={client}>
      <ActivityApiProvider api={api}>
        <ActivityRecordGroup target={target} />
      </ActivityApiProvider>
    </QueryClientProvider>,
  )
  return { ...view, client }
}

describe('the activity trail (C156, AC-38)', () => {
  test('C156: a title and a dueAt change render the actor, the pt-BR time and "Título" and "Prazo" with from and to', async () => {
    const { api } = fakeActivityApi([
      makeEvent({
        changes: [
          { field: 'title', from: 'Enviar proposta', to: 'Enviar proposta revisada' },
          { field: 'dueAt', from: null, to: '2026-11-05T15:00:00.000Z' },
        ],
      }),
    ])
    renderTrail(api)

    const [trail] = await screen.findAllByRole('list')
    const text = trail?.textContent ?? ''
    expect(text).toContain('Ana')
    expect(text).toContain('30 de outubro de 2026 às 12:00')
    expect(text).toContain('Título: de Enviar proposta para Enviar proposta revisada')
    expect(text).toContain('Prazo: de vazio para 5 de novembro de 2026 às 12:00')
  })

  test('an update with a status change shows the closed values by their pt-BR label', async () => {
    const { api } = fakeActivityApi([makeEvent({ changes: [{ field: 'status', from: 'pending', to: 'in_progress' }] })])
    renderTrail(api)
    await waitFor(() => expect(document.body.textContent).toContain('Status: de Pendente para Em andamento'))
  })

  test('an agenda entry names its own fields, and a rich-text field says only that it changed', async () => {
    const { api } = fakeActivityApi([
      makeEvent({
        changes: [
          { field: 'location', from: null, to: 'Sala 2' },
          { field: 'description', from: 'a', to: 'b' },
        ],
      }),
    ])
    renderTrail(api, { type: 'agenda_entry', id: 4 })
    await waitFor(() => expect(document.body.textContent).toContain('Local: de vazio para Sala 2'))
    expect(document.body.textContent).toContain('Descrição: de a para b')

    const note = fakeActivityApi([makeEvent({ changes: [{ field: 'body', from: { a: 1 }, to: { a: 2 } }] })])
    cleanup()
    renderTrail(note.api, { type: 'note', id: 2 })
    await waitFor(() => expect(document.body.textContent).toContain('Conteúdo: alterado'))
    expect(document.body.textContent).not.toContain('de conteúdo')
  })

  test('C211: a document_attached event reads "Documento anexado: contrato.pdf" with its actor and time, and document_removed likewise', async () => {
    const { api } = fakeActivityApi([
      makeEvent({ id: 2, action: 'document_removed', documentName: 'contrato.pdf', actor: { id: 2, name: 'Bruno' } }),
      makeEvent({ id: 1, action: 'document_attached', documentName: 'contrato.pdf' }),
    ])
    renderTrail(api)

    const items = within(await screen.findByRole('list')).getAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(items[0]?.textContent).toContain('Documento removido: contrato.pdf')
    expect(items[0]?.textContent).toContain('Bruno')
    expect(items[1]?.textContent).toContain('Documento anexado: contrato.pdf')
    expect(items[1]?.textContent).toContain('Ana')
    expect(items[1]?.textContent).toContain('30 de outubro de 2026 às 12:00')
  })

  test('an event with no actor is the system', async () => {
    const { api } = fakeActivityApi([makeEvent({ actor: null, action: 'created' })])
    renderTrail(api)
    expect(await screen.findByText('Criado')).toBeTruthy()
    expect(screen.getByText(/Sistema/)).toBeTruthy()
  })

  test('shows the first events and the rest after "Ver mais"', async () => {
    const events = Array.from({ length: 12 }, (_, index) => makeEvent({ id: index + 1, action: 'updated' }))
    const { api } = fakeActivityApi(events)
    renderTrail(api)

    expect(within(await screen.findByRole('list')).getAllByRole('listitem')).toHaveLength(10)
    fireEvent.click(screen.getByRole('button', { name: 'Ver mais' }))
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(12)
    expect(screen.queryByRole('button', { name: 'Ver mais' })).toBeNull()
  })

  test('an empty trail says so, a failed read says so with a retry, and the group names the record it reads', async () => {
    const empty = fakeActivityApi([])
    renderTrail(empty.api, { type: 'note', id: 9 })
    expect(await screen.findByText('Nenhuma atividade registrada ainda.')).toBeTruthy()
    expect(empty.calls).toEqual([{ type: 'note', id: 9 }])

    cleanup()
    renderTrail(fakeActivityApi('fail').api)
    expect((await screen.findByRole('alert')).textContent).toBe('Não foi possível carregar a atividade.')
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy()
  })

  test('a document is never a trail subject: nothing renders and nothing is read', () => {
    const { api, calls } = fakeActivityApi([])
    const { container } = renderTrail(api, { type: 'document', id: 3 })
    expect(container.textContent).toBe('')
    expect(calls).toEqual([])
  })
})

describe('the trail refreshes after a write to its record (I40, ADR-0005 §4)', () => {
  test('I40: a task update invalidates ["activity", "task", id] and leaves another task\'s trail alone', async () => {
    const client = testQueryClient()
    client.setQueryData(['activity', 'task', 1], [])
    client.setQueryData(['activity', 'task', 2], [])
    expect(activityKeys.record({ type: 'task', id: 1 })).toEqual(['activity', 'task', 1])

    const api = fakeTasksApi({ tasks: [makeTask({ id: 1 }), makeTask({ id: 2 })] }).api
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>
        <TasksApiProvider api={api}>{children}</TasksApiProvider>
      </QueryClientProvider>
    )
    const { result } = renderHook(() => useUpdateTask(1), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({ title: 'Outro título' })
    })

    await waitFor(() => expect(client.getQueryState(['activity', 'task', 1])?.isInvalidated).toBe(true))
    expect(client.getQueryState(['activity', 'task', 2])?.isInvalidated).toBe(false)
  })
})
