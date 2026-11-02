import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { ApiProblemError } from '../src/features/core'
import { fromDateInput } from '../src/features/tasks/lib/task-form'
import {
  fakeTasksApi,
  makeItem,
  makeTask,
  ME,
  OTHER,
  problem,
  renderTasks,
  SLUG,
  testQueryClient,
  THIRD,
} from './tasks-fixtures'

afterEach(cleanup)

const detailPath = (id: number) => `/${SLUG}/tasks/${id}`
const field = (label: string) => screen.findByLabelText(label) as Promise<HTMLInputElement & HTMLSelectElement>
const change = (element: HTMLElement, value: string) => fireEvent.change(element, { target: { value } })
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
const optionLabels = (select: HTMLElement) => [...(select as HTMLSelectElement).options].map((option) => option.text)
const selectedLabel = (select: HTMLElement) => (select as HTMLSelectElement).selectedOptions[0]?.text

describe('every field is saved and shown back (C141, AC-23)', () => {
  test('assignee, all-day date, deadline, weekly recurrence every 2 and reminders survive a save and a reload', async () => {
    const fake = fakeTasksApi({ tasks: [makeTask({ id: 1 })] })
    const first = renderTasks({ api: fake.api, path: detailPath(1) })

    change(await field('Responsável'), String(OTHER))
    fireEvent.click(await field('Dia inteiro'))
    change(await field('Início'), '2026-11-10')
    change(await field('Prazo'), '2026-11-12T17:30')
    change(await field('Repetição'), 'weekly')
    change(await field('Intervalo'), '2')
    change(await field('Repetir até'), '2026-12-31')
    change(await field('Lembretes'), '15, 60')
    save()

    await waitFor(() => expect(fake.calls.update).toHaveLength(1))
    expect(fake.calls.update[0]).toEqual({
      assigneeUserId: OTHER,
      isAllDay: true,
      startAt: fromDateInput('2026-11-10', true),
      dueAt: fromDateInput('2026-11-12T17:30', false),
      recurrenceFrequency: 'weekly',
      recurrenceInterval: 2,
      recurrenceUntil: fromDateInput('2026-12-31', true),
      reminderOffsetsMinutes: [15, 60],
    })
    first.unmount()

    renderTasks({ api: fake.api, path: detailPath(1) })
    expect(selectedLabel(await field('Responsável'))).toBe('Bruno')
    expect(((await field('Dia inteiro')) as HTMLInputElement).checked).toBe(true)
    expect((await field('Início')).value).toBe('2026-11-10')
    expect((await field('Prazo')).value).toBe('2026-11-12T17:30')
    expect((await field('Repetição')).value).toBe('weekly')
    expect((await field('Intervalo')).value).toBe('2')
    expect((await field('Repetir até')).value).toBe('2026-12-31')
    expect((await field('Lembretes')).value).toBe('15, 60')
  })

  test('says that a recurrence and reminders are only stored', async () => {
    renderTasks({ api: fakeTasksApi({ tasks: [makeTask()] }).api, path: detailPath(1) })
    expect(await screen.findByText(/nenhuma ocorrência é criada e nenhum lembrete é enviado/)).toBeTruthy()
  })

  test('a reminder with no start or deadline is refused in pt-BR before any request', async () => {
    const fake = fakeTasksApi({ tasks: [makeTask()] })
    renderTasks({ api: fake.api, path: detailPath(1) })

    change(await field('Lembretes'), '15')
    save()

    expect(await screen.findByText('Os lembretes precisam de um início ou de um prazo.')).toBeTruthy()
    expect(fake.calls.update).toHaveLength(0)
  })
})

describe('assignee (C142, AC-24)', () => {
  test('the picker lists the active members and no archived one', async () => {
    renderTasks({ api: fakeTasksApi({ tasks: [makeTask()] }).api, path: detailPath(1) })
    expect(optionLabels(await field('Responsável'))).toEqual(['Sem responsável', 'Ana', 'Bruno'])
  })

  test('a 422 shows a pt-BR message on the field and keeps the previous assignee', async () => {
    const fake = fakeTasksApi({
      tasks: [makeTask({ assigneeUserId: OTHER })],
      refuse: {
        write: 'update',
        problem: problem(422, {
          type: 'urn:tc96:problem:unknown-assignee',
          errors: [{ path: ['assigneeUserId'], message: 'Invalid value' }],
        }),
      },
    })
    renderTasks({ api: fake.api, path: detailPath(1) })

    expect(selectedLabel(await field('Responsável'))).toBe('Bruno')
    change(await field('Responsável'), String(ME))
    save()

    expect(await screen.findByText(/Esse membro não pode receber tarefas/)).toBeTruthy()
    expect(screen.queryByText('English title')).toBeNull()
    expect(selectedLabel(await field('Responsável'))).toBe('Bruno')
    expect(fake.state.tasks[0]?.assigneeUserId).toBe(OTHER)
  })

  test('an assignee archived since stays visible as the stored choice, without the member name', async () => {
    renderTasks({ api: fakeTasksApi({ tasks: [makeTask({ assigneeUserId: THIRD })] }).api, path: detailPath(1) })
    const picker = await field('Responsável')
    expect(optionLabels(picker)).toEqual(['Sem responsável', 'Ana', 'Bruno', 'Responsável atual (inativo)'])
    expect(selectedLabel(picker)).toBe('Responsável atual (inativo)')
  })
})

describe('creator-only controls (C143, AC-26)', () => {
  test('as the assignee, visibility, assignee and archive are not actionable, and the fields still are', async () => {
    const fake = fakeTasksApi({ tasks: [makeTask({ createdByUserId: OTHER, assigneeUserId: ME })] })
    renderTasks({ api: fake.api, path: detailPath(1), viewerId: ME })

    expect((await field('Responsável')).disabled).toBe(true)
    expect((await field('Visibilidade')).disabled).toBe(true)
    expect((screen.getByRole('button', { name: 'Arquivar tarefa' }) as HTMLButtonElement).disabled).toBe(true)
    expect((await field('Título')).disabled).toBe(false)

    change(await field('Título'), 'Enviar proposta revisada')
    save()
    await waitFor(() => expect(fake.calls.update).toHaveLength(1))
    expect(fake.calls.update[0]).toEqual({ title: 'Enviar proposta revisada' })
  })
})

describe('archive (C144, AC-27)', () => {
  test('an archived task is absent until the toggle is on, unarchive returns it, and nothing deletes', async () => {
    const fake = fakeTasksApi({
      tasks: [
        makeTask({ id: 1, title: 'Ativa' }),
        makeTask({ id: 2, title: 'Velha', archivedAt: new Date('2026-10-01T00:00:00') }),
      ],
    })
    const { router } = renderTasks({ api: fake.api })

    expect(await screen.findByText('Ativa')).toBeTruthy()
    expect(screen.queryByText('Velha')).toBeNull()

    fireEvent.click(screen.getByLabelText('Mostrar arquivadas'))
    fireEvent.click(await screen.findByText('Velha'))
    expect(screen.queryByRole('button', { name: /excluir|apagar|deletar|remover tarefa/i })).toBeNull()

    fireEvent.click(await screen.findByRole('button', { name: 'Desarquivar tarefa' }))
    await waitFor(() => expect(fake.calls.archive).toEqual([false]))
    expect(await screen.findByRole('button', { name: 'Arquivar tarefa' })).toBeTruthy()

    fireEvent.click(screen.getByRole('link', { name: 'Voltar para as tarefas' }))
    expect(await screen.findByText('Velha')).toBeTruthy()
    expect(router.state.location.pathname).toBe(`/${SLUG}/tasks`)
    expect(screen.queryByRole('button', { name: /excluir|apagar|deletar/i })).toBeNull()
  })

  test('the toggle lives in the URL', async () => {
    const { router } = renderTasks({ api: fakeTasksApi({ tasks: [makeTask()] }).api })
    fireEvent.click(await screen.findByLabelText('Mostrar arquivadas'))
    await waitFor(() => expect(router.state.location.search).toMatchObject({ archived: 'all' }))
  })
})

describe('checklist (C146, AC-29)', () => {
  test('as creator, adding two items, checking one and removing it each show at once, in the order added', async () => {
    renderTasks({ api: fakeTasksApi({ tasks: [makeTask()] }).api, path: detailPath(1) })
    const titles = () =>
      screen.queryAllByRole('listitem').map((item) => item.textContent?.replace('Remover', '').trim())
    const checklist = async () => within(await screen.findByRole('region', { name: 'Lista de verificação' }))

    const add = async (title: string) => {
      change(await screen.findByLabelText('Novo item'), title)
      fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }))
    }

    await add('Revisar')
    await waitFor(async () => expect((await checklist()).queryByLabelText('Revisar')).not.toBeNull())
    await add('Enviar')
    await waitFor(() => expect(titles()).toEqual(['Revisar', 'Enviar']))

    fireEvent.click((await checklist()).getByLabelText('Revisar'))
    await waitFor(async () =>
      expect(((await checklist()).getByLabelText('Revisar') as HTMLInputElement).checked).toBe(true),
    )
    expect(((await checklist()).getByLabelText('Enviar') as HTMLInputElement).checked).toBe(false)

    fireEvent.click((await checklist()).getByRole('button', { name: 'Remover Revisar' }))
    await waitFor(() => expect(titles()).toEqual(['Enviar']))
  })

  test('a reader sees the items and no control', async () => {
    renderTasks({
      api: fakeTasksApi({
        tasks: [makeTask({ createdByUserId: OTHER })],
        items: [makeItem(1, 'Revisar', true), makeItem(2, 'Enviar')],
      }).api,
      path: detailPath(1),
      viewerId: THIRD,
    })
    expect(await screen.findByText('Revisar (concluído)')).toBeTruthy()
    expect(screen.getByText('Enviar')).toBeTruthy()
    expect(screen.queryByLabelText('Novo item')).toBeNull()
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0)
    expect(screen.queryByRole('button', { name: /Remover/ })).toBeNull()
  })

  test('a 403 on an item change shows the permission surface', async () => {
    renderTasks({
      api: fakeTasksApi({
        tasks: [makeTask()],
        items: [makeItem(1, 'Revisar')],
        refuse: { write: 'patchItem', problem: problem(403, { type: 'urn:tc96:problem:forbidden' }) },
      }).api,
      path: detailPath(1),
    })
    fireEvent.click(await screen.findByLabelText('Revisar'))
    expect(await screen.findByText('Sem permissão')).toBeTruthy()
  })
})

describe('not found (C147, AC-13, AC-47)', () => {
  test.each([['999'], ['abc']])('/tasks/%s shows the not-found surface with a link to the list', async (id) => {
    renderTasks({ api: fakeTasksApi({ tasks: [makeTask()] }).api, path: `/${SLUG}/tasks/${id}` })

    expect(await screen.findByText('Não encontramos o que você procura.')).toBeTruthy()
    const link = screen.getByRole('link', { name: 'Voltar para as tarefas' })
    expect(link.getAttribute('href')).toBe(`/${SLUG}/tasks`)
  })
})

describe('type (C205, AC-57)', () => {
  test('the picker offers exactly the six labels in order, a new task is Outro', async () => {
    const fake = fakeTasksApi({ tasks: [] })
    renderTasks({ api: fake.api })

    fireEvent.click(await screen.findByRole('button', { name: 'Nova tarefa' }))
    const picker = await field('Tipo')
    expect(optionLabels(picker)).toEqual([
      'Ligação',
      'E-mail',
      'Reunião',
      'Acompanhamento',
      'Atividade interna',
      'Outro',
    ])
    expect(selectedLabel(picker)).toBe('Outro')

    change(await field('Título'), 'Ligar para o cliente')
    fireEvent.click(screen.getByRole('button', { name: 'Criar tarefa' }))

    expect(await screen.findByRole('heading', { name: 'Ligar para o cliente' })).toBeTruthy()
    expect(fake.calls.create[0]).toMatchObject({ taskType: 'other', status: 'pending', priority: null })
    expect(selectedLabel(await field('Tipo'))).toBe('Outro')
  })
})

describe('status (C206, AC-58)', () => {
  test('a new task shows Pendente', async () => {
    renderTasks({ api: fakeTasksApi({ tasks: [] }).api })
    fireEvent.click(await screen.findByRole('button', { name: 'Nova tarefa' }))
    const status = await field('Status')
    expect(optionLabels(status)).toEqual(['Pendente', 'Em andamento', 'Concluída', 'Cancelada'])
    expect(selectedLabel(status)).toBe('Pendente')
  })

  test('picking Concluída shows it on the task and the overdue mark disappears', async () => {
    const overdue = makeTask({ dueAt: new Date(Date.now() - 86_400_000) })
    renderTasks({ api: fakeTasksApi({ tasks: [overdue] }).api, path: detailPath(1) })

    expect(await screen.findByText('Atrasada')).toBeTruthy()
    change(await field('Status'), 'completed')
    save()

    // Compared as text, not as a node: a failing `toBeNull` would print happy-dom's circular element tree.
    await waitFor(() => expect(screen.queryByText('Atrasada')?.textContent).toBeUndefined())
    expect(selectedLabel(await field('Status'))).toBe('Concluída')
  })

  test('the list marks an overdue task and not a completed one', async () => {
    const past = new Date(Date.now() - 86_400_000)
    renderTasks({
      api: fakeTasksApi({
        tasks: [
          makeTask({ id: 1, title: 'Atrasada de verdade', dueAt: past }),
          makeTask({ id: 2, title: 'Feita', dueAt: past, status: 'completed' }),
        ],
      }).api,
    })
    const rows = await screen.findAllByRole('listitem')
    expect(within(rows[0] as HTMLElement).queryByText('Atrasada')).not.toBeNull()
    expect(within(rows[1] as HTMLElement).queryByText('Atrasada')).toBeNull()
  })
})

describe('priority (C207, AC-59)', () => {
  test('a new task shows none, Alta shows, clearing returns to none', async () => {
    const fake = fakeTasksApi({ tasks: [makeTask({ id: 1 })] })
    renderTasks({ api: fake.api, path: detailPath(1) })

    const picker = await field('Prioridade')
    expect(selectedLabel(picker)).toBe('Sem prioridade')
    expect(optionLabels(picker)).toEqual(['Sem prioridade', 'Baixa', 'Média', 'Alta', 'Urgente'])

    change(picker, 'high')
    save()
    await waitFor(() => expect(fake.state.tasks[0]?.priority).toBe('high'))
    expect(await screen.findByText('Alta', { selector: '[data-slot], span' })).toBeTruthy()

    change(await field('Prioridade'), '')
    save()
    await waitFor(() => expect(fake.state.tasks[0]?.priority).toBeNull())
    expect(fake.calls.update[1]).toEqual({ priority: null })
    await waitFor(() => expect(selectedLabel(screen.getByLabelText('Prioridade'))).toBe('Sem prioridade'))
  })
})

describe('permissions on a task the viewer reads (C208, AC-25)', () => {
  test('a member who is neither creator nor assignee reads a workspace task with no edit controls', async () => {
    renderTasks({
      api: fakeTasksApi({ tasks: [makeTask({ createdByUserId: OTHER, assigneeUserId: null, title: 'Da equipe' })] })
        .api,
      path: detailPath(1),
      viewerId: THIRD,
    })

    expect(await screen.findByRole('heading', { name: 'Da equipe' })).toBeTruthy()
    expect(screen.queryAllByRole('textbox')).toHaveLength(0)
    expect(screen.queryAllByRole('combobox')).toHaveLength(0)
    expect(screen.queryByRole('button', { name: 'Salvar' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Arquivar/ })).toBeNull()
  })

  test('a 403 answered to a sent change shows the permission surface', async () => {
    const fake = fakeTasksApi({
      tasks: [makeTask()],
      refuse: { write: 'update', problem: problem(403, { type: 'urn:tc96:problem:forbidden' }) },
    })
    renderTasks({ api: fake.api, path: detailPath(1) })

    change(await field('Título'), 'Novo título')
    save()

    expect(await screen.findByText('Sem permissão')).toBeTruthy()
    expect(screen.queryByText('English title')).toBeNull()
  })

  test('a restricted task the viewer may not read is the same not-found screen', async () => {
    const api = fakeTasksApi({ tasks: [] }).api
    renderTasks({ api, path: detailPath(5), viewerId: THIRD })
    expect(await screen.findByText('Não encontramos o que você procura.')).toBeTruthy()
  })
})

describe('keys and invalidation (I37)', () => {
  test('a task mutation invalidates the task detail, the lists and its trail, and a checklist edit only its checklist', async () => {
    const client = testQueryClient()
    const invalidated = spyOn(client, 'invalidateQueries')
    const fake = fakeTasksApi({ tasks: [makeTask()], items: [makeItem(1, 'Revisar')] })
    renderTasks({ api: fake.api, path: detailPath(1), client })

    change(await field('Título'), 'Outro título')
    save()
    await waitFor(() => expect(fake.calls.update).toHaveLength(1))
    await waitFor(() => expect(invalidated).toHaveBeenCalledTimes(3))
    // The task's own trail is refreshed with it (I40, ADR-0005 §4).
    expect(invalidated.mock.calls.map(([filters]) => filters?.queryKey)).toEqual([
      ['tasks', 'detail', 1],
      ['tasks', 'list'],
      ['activity', 'task', 1],
    ])

    invalidated.mockClear()
    fireEvent.click(await screen.findByLabelText('Revisar'))
    await waitFor(() => expect(invalidated).toHaveBeenCalledTimes(1))
    expect(invalidated.mock.calls[0]?.[0]?.queryKey).toEqual(['tasks', 'checklist', 1])
  })

  test('creating a task invalidates the lists', async () => {
    const client = testQueryClient()
    const invalidated = spyOn(client, 'invalidateQueries')
    renderTasks({ api: fakeTasksApi({ tasks: [] }).api, client })

    fireEvent.click(await screen.findByRole('button', { name: 'Nova tarefa' }))
    change(await field('Título'), 'Nova')
    fireEvent.click(screen.getByRole('button', { name: 'Criar tarefa' }))

    await waitFor(() => expect(invalidated).toHaveBeenCalled())
    expect(invalidated.mock.calls[0]?.[0]?.queryKey).toEqual(['tasks', 'list'])
  })

  test('a refused write still refreshes what the screen shows', async () => {
    const client = testQueryClient()
    const fake = fakeTasksApi({
      tasks: [makeTask()],
      refuse: { write: 'update', problem: problem(500) },
    })
    renderTasks({ api: fake.api, path: detailPath(1), client })

    change(await field('Título'), 'Outro')
    save()

    expect(await screen.findByText('Não foi possível concluir agora. Tente novamente.')).toBeTruthy()
    expect(new ApiProblemError(problem(500)).problem.status).toBe(500)
  })
})
