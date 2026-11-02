import { afterEach, describe, expect, mock, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { renderHook, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { TagResponse } from '@tc96/tags/contract'
import type { MemberResponse, WorkspaceResponse } from '@tc96/workspaces/contract'
import type { MemberRole } from '@tc96/workspaces/contract/query'
import type { ReactNode } from 'react'
import { ApiProblemError, createQueryClient, type Problem } from '../src/features/core'
import { tagsKeys, TagsSettingsPage } from '../src/features/tags'
import { useCreateTag, useRemoveTag, useUpdateTag } from '../src/features/tags/api/tags-mutations'
import { membersKeys, MembersSettingsPage, WorkspaceSettingsPage, workspacesKeys } from '../src/features/workspaces'
import { useChangeMemberRole } from '../src/features/workspaces/api/members-mutations'
import { useRenameWorkspace } from '../src/features/workspaces/api/workspace-mutations'

afterEach(cleanup)

const problem = (status: number, code?: string, extra: Partial<Problem> = {}): Problem => ({
  type: code ? `urn:tc96:problem:${code}` : 'about:blank',
  title: 'English title',
  status,
  ...extra,
})
const refuse = (status: number, code?: string) =>
  mock(async () => {
    throw new ApiProblemError(problem(status, code))
  })

const acme: WorkspaceResponse = { id: 1, name: 'Acme', slug: 'acme' }

const member = (id: number, role: MemberRole, extra: Partial<MemberResponse> = {}): MemberResponse => ({
  id,
  role,
  archivedAt: null,
  user: { id: id + 100, name: `Pessoa ${id}`, email: `pessoa${id}@example.com` },
  ...extra,
})

const tag = (id: number, name: string, color: TagResponse['color'] = 'gray'): TagResponse => ({ id, name, color })

function seededClient(seed: (client: QueryClient) => void) {
  const client = createQueryClient()
  client.setDefaultOptions({
    queries: { ...client.getDefaultOptions().queries, retry: false },
    mutations: { retry: false },
  })
  seed(client)
  return client
}

/** Mounts `view` in a router, under a `$slug` route like the app's; the router needs one to render `Link`s. */
function renderScreen(client: QueryClient, view: () => ReactNode) {
  const root = createRootRoute()
  const page = createRoute({ getParentRoute: () => root, path: '/', component: view })
  const router = createRouter({
    routeTree: root.addChildren([page]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  return render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

const withClient =
  (client: QueryClient) =>
  ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>

describe('workspace name (C133, C134)', () => {
  const seededWorkspace = () => seededClient((c) => c.setQueryData(workspacesKeys.current(), acme))

  test('blur with a new name sends one rename and shows the saved name; the slug is not an input (C133)', async () => {
    const rename = mock(async ({ name }: { name: string }) => ({ ...acme, name }))
    renderScreen(seededWorkspace(), () => <WorkspaceSettingsPage rename={rename} role="owner" />)

    const field = (await screen.findByLabelText('Nome do workspace')) as HTMLInputElement
    fireEvent.input(field, { target: { value: '  Acme Jurídico  ' } })
    fireEvent.blur(field)

    await waitFor(() => expect(rename).toHaveBeenCalledTimes(1))
    expect(rename.mock.calls[0]?.[0]).toEqual({ name: 'Acme Jurídico' })
    await waitFor(() => expect(field.value).toBe('Acme Jurídico'))

    expect(screen.getByText('acme')).toBeTruthy()
    expect(screen.queryByLabelText('Endereço')).toBeNull()
    expect(screen.getAllByRole('textbox')).toHaveLength(1)
  })

  test('blur unchanged sends nothing, whitespace around the stored name included (C133)', async () => {
    const rename = mock(async ({ name }: { name: string }) => ({ ...acme, name }))
    renderScreen(seededWorkspace(), () => <WorkspaceSettingsPage rename={rename} role="owner" />)

    const field = await screen.findByLabelText('Nome do workspace')
    fireEvent.blur(field)
    fireEvent.input(field, { target: { value: ' Acme ' } })
    fireEvent.blur(field)

    await waitFor(() => expect((field as HTMLInputElement).value).toBe('Acme'))
    expect(rename).not.toHaveBeenCalled()
  })

  test('a blank name shows a pt-BR error and sends nothing (C133)', async () => {
    const rename = mock(async ({ name }: { name: string }) => ({ ...acme, name }))
    renderScreen(seededWorkspace(), () => <WorkspaceSettingsPage rename={rename} role="owner" />)

    const field = await screen.findByLabelText('Nome do workspace')
    fireEvent.input(field, { target: { value: '   ' } })
    fireEvent.blur(field)

    expect(await screen.findByText('O nome precisa ter ao menos 2 caracteres.')).toBeTruthy()
    expect(rename).not.toHaveBeenCalled()
  })

  test('a 403 shows the permission surface and the field returns to the stored name (C134)', async () => {
    // The page still holds the role it loaded with (admin); the api reads access on every request and already sees a
    // member, so it refuses.
    const rename = refuse(403, 'forbidden')
    renderScreen(seededWorkspace(), () => <WorkspaceSettingsPage rename={rename} role="admin" />)

    const field = (await screen.findByLabelText('Nome do workspace')) as HTMLInputElement
    fireEvent.input(field, { target: { value: 'Outro nome' } })
    fireEvent.blur(field)

    expect(await screen.findByText('Sem permissão')).toBeTruthy()
    expect(field.value).toBe('Acme')
  })

  test('a member sees the name read-only and nothing is sent; an admin can edit it', async () => {
    const rename = mock(async ({ name }: { name: string }) => ({ ...acme, name }))
    renderScreen(seededWorkspace(), () => <WorkspaceSettingsPage rename={rename} role="member" />)
    const field = (await screen.findByLabelText('Nome do workspace')) as HTMLInputElement
    expect(field.readOnly).toBe(true)
    fireEvent.input(field, { target: { value: 'Outro' } })
    fireEvent.blur(field)
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(rename).not.toHaveBeenCalled()
    cleanup()
    renderScreen(seededWorkspace(), () => <WorkspaceSettingsPage role="admin" />)
    expect(((await screen.findByLabelText('Nome do workspace')) as HTMLInputElement).readOnly).toBe(false)
  })
})

describe('members (C135 to C138, C203, C204)', () => {
  const members = [
    member(1, 'owner'),
    member(2, 'owner'),
    member(3, 'admin'),
    member(4, 'member'),
    member(5, 'member', { archivedAt: new Date('2026-10-01T12:00:00Z') }),
  ]
  const seeded = () => seededClient((c) => c.setQueryData(membersKeys.list(), members))
  const rowOf = async (name: string) => (await screen.findByText(name)).closest('li') as HTMLElement

  test('archive asks for confirmation, then the row says Arquivado with a Restaurar action; restore undoes it (C135)', async () => {
    const archive = mock(async ({ id }: { id: number }) => member(id, 'member', { archivedAt: new Date() }))
    const unarchive = mock(async ({ id }: { id: number }) => member(id, 'member'))
    renderScreen(seeded(), () => <MembersSettingsPage actions={{ archive, unarchive }} role="owner" />)

    const row = await rowOf('Pessoa 4')
    expect(within(row).queryByText('Arquivado')).toBeNull()
    fireEvent.click(within(row).getByRole('button', { name: 'Arquivar' }))
    expect(archive).not.toHaveBeenCalled()
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmar arquivamento' }))

    await waitFor(() => expect(archive).toHaveBeenCalledTimes(1))
    expect(archive.mock.calls[0]?.[0]).toEqual({ id: 4 })
    await waitFor(() => expect(within(row).getByText('Arquivado')).toBeTruthy())
    fireEvent.click(within(row).getByRole('button', { name: 'Restaurar' }))

    await waitFor(() => expect(unarchive).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(within(row).queryByText('Arquivado')).toBeNull())
    expect(within(row).getByRole('button', { name: 'Arquivar' })).toBeTruthy()
  })

  test('declining the confirmation archives nothing (C135)', async () => {
    const archive = mock(async ({ id }: { id: number }) => member(id, 'member', { archivedAt: new Date() }))
    renderScreen(seeded(), () => <MembersSettingsPage actions={{ archive }} role="owner" />)

    fireEvent.click(within(await rowOf('Pessoa 4')).getByRole('button', { name: 'Arquivar' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Manter membro' }))

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Confirmar arquivamento' })).toBeNull())
    expect(archive).not.toHaveBeenCalled()
  })

  test('no row offers a delete or remove action, for any role (C136)', async () => {
    for (const role of ['owner', 'admin', 'member'] as const) {
      renderScreen(seeded(), () => <MembersSettingsPage role={role} />)
      await screen.findByText('Pessoa 1')
      expect(screen.queryByRole('button', { name: /remover|excluir|apagar|deletar|delete|remove/i })).toBeNull()
      cleanup()
    }
  })

  test('a 409 last-owner shows a pt-BR message and the row keeps owner and active (C137)', async () => {
    const changeRole = refuse(409, 'last-owner')
    const archive = refuse(409, 'last-owner')
    renderScreen(seeded(), () => <MembersSettingsPage actions={{ changeRole, archive }} role="owner" />)

    const row = await rowOf('Pessoa 1')
    fireEvent.change(within(row).getByRole('combobox', { name: 'Papel de Pessoa 1' }), { target: { value: 'member' } })
    expect(await within(row).findByText('O workspace precisa manter ao menos um proprietário ativo.')).toBeTruthy()
    expect((within(row).getByRole('combobox') as HTMLSelectElement).value).toBe('owner')

    fireEvent.click(within(row).getByRole('button', { name: 'Arquivar' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmar arquivamento' }))
    await waitFor(() => expect(archive).toHaveBeenCalledTimes(1))
    expect(await within(row).findByText('O workspace precisa manter ao menos um proprietário ativo.')).toBeTruthy()
    expect(within(row).queryByText('Arquivado')).toBeNull()
    expect((within(row).getByRole('combobox') as HTMLSelectElement).value).toBe('owner')
  })

  test('as owner, a member offers owner, admin and member, and a change shows the new role (C138)', async () => {
    const changeRole = mock(async ({ id, role }: { id: number; role: MemberRole }) => member(id, role))
    renderScreen(seeded(), () => <MembersSettingsPage actions={{ changeRole }} role="owner" />)

    const row = await rowOf('Pessoa 4')
    const select = within(row).getByRole('combobox', { name: 'Papel de Pessoa 4' }) as HTMLSelectElement
    expect([...select.options].map((option) => option.value)).toEqual(['owner', 'admin', 'member'])
    expect(select.value).toBe('member')

    fireEvent.change(select, { target: { value: 'admin' } })

    await waitFor(() => expect(changeRole).toHaveBeenCalledTimes(1))
    expect(changeRole.mock.calls[0]?.[0]).toEqual({ id: 4, role: 'admin' })
    await waitFor(() => expect(select.value).toBe('admin'))
  })

  test("as admin, an owner's row has no select and no archive, and no select offers owner (C203)", async () => {
    renderScreen(seeded(), () => <MembersSettingsPage role="admin" />)

    const ownerRow = await rowOf('Pessoa 1')
    expect(within(ownerRow).queryByRole('combobox')).toBeNull()
    expect(within(ownerRow).queryByRole('button')).toBeNull()
    expect(within(ownerRow).getByText('Proprietário')).toBeTruthy()

    for (const select of screen.getAllByRole('combobox') as HTMLSelectElement[]) {
      expect([...select.options].map((option) => option.value)).toEqual(['admin', 'member'])
    }
  })

  test('as admin, a 403 shows the permission surface (C203)', async () => {
    const archive = refuse(403, 'forbidden')
    renderScreen(seeded(), () => <MembersSettingsPage actions={{ archive }} role="admin" />)

    fireEvent.click(within(await rowOf('Pessoa 4')).getByRole('button', { name: 'Arquivar' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmar arquivamento' }))

    expect(await screen.findByText('Sem permissão')).toBeTruthy()
  })

  test('as member, no row offers a select, archive or restore (C204)', async () => {
    renderScreen(seeded(), () => <MembersSettingsPage role="member" />)

    await screen.findByText('Pessoa 5')
    expect(screen.queryByRole('combobox')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.getByText('Arquivado')).toBeTruthy()
  })
})

describe('tag catalog (C139, C140)', () => {
  const seeded = () => seededClient((c) => c.setQueryData(tagsKeys.list(), [tag(1, 'Urgente'), tag(2, 'Cliente')]))

  test('as admin, create, rename and remove a tag update the list (C139)', async () => {
    const create = mock(async ({ name, color }: { name: string; color: TagResponse['color'] }) => tag(3, name, color))
    const update = mock(async ({ id, changes }: { id: number; changes: { name?: string } }) =>
      tag(id, changes.name ?? 'x'),
    )
    const remove = mock(async (_input: { id: number }) => null)
    renderScreen(seeded(), () => <TagsSettingsPage actions={{ update, remove }} create={create} role="admin" />)

    fireEvent.input(await screen.findByLabelText('Nome da nova tag'), { target: { value: '  Prazo   curto ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar tag' }))
    await waitFor(() => expect(create).toHaveBeenCalledTimes(1))
    expect(create.mock.calls[0]?.[0]).toEqual({ name: 'Prazo curto', color: 'gray' })
    expect(await screen.findByLabelText('Nome da tag Prazo curto')).toBeTruthy()

    const rename = screen.getByLabelText('Nome da tag Cliente')
    fireEvent.input(rename, { target: { value: 'Clientes VIP' } })
    fireEvent.blur(rename)
    await waitFor(() => expect(update).toHaveBeenCalledTimes(1))
    expect(update.mock.calls[0]?.[0]).toEqual({ id: 2, changes: { name: 'Clientes VIP' } })
    expect(await screen.findByLabelText('Nome da tag Clientes VIP')).toBeTruthy()
    expect(screen.queryByLabelText('Nome da tag Cliente')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Remover tag Urgente' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmar remoção' }))
    await waitFor(() => expect(remove).toHaveBeenCalledTimes(1))
    expect(remove.mock.calls[0]?.[0]).toEqual({ id: 1 })
    await waitFor(() => expect(screen.queryByLabelText('Nome da tag Urgente')).toBeNull())
  })

  test('as member the list shows with no edit actions (C139)', async () => {
    renderScreen(seeded(), () => <TagsSettingsPage role="member" />)

    expect(await screen.findByText('Urgente')).toBeTruthy()
    expect(screen.getByText('Cliente')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.queryByRole('combobox')).toBeNull()
  })

  test('a 409 on create shows "Essa tag já existe" and adds no row (C140)', async () => {
    const create = refuse(409, 'duplicate')
    renderScreen(seeded(), () => <TagsSettingsPage create={create} role="owner" />)

    fireEvent.input(await screen.findByLabelText('Nome da nova tag'), { target: { value: 'urgente' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar tag' }))

    expect(await screen.findByText('Essa tag já existe')).toBeTruthy()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  test('a blank name sends nothing', async () => {
    const create = mock(async () => tag(9, 'x'))
    renderScreen(seeded(), () => <TagsSettingsPage create={create} role="owner" />)

    fireEvent.input(await screen.findByLabelText('Nome da nova tag'), { target: { value: '   ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar tag' }))

    expect(await screen.findByText('Informe o nome da tag, com até 40 caracteres.')).toBeTruthy()
    expect(create).not.toHaveBeenCalled()
  })

  test('a 403 on create shows the permission surface', async () => {
    const create = refuse(403, 'forbidden')
    renderScreen(seeded(), () => <TagsSettingsPage create={create} role="admin" />)

    fireEvent.input(await screen.findByLabelText('Nome da nova tag'), { target: { value: 'Nova' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar tag' }))

    expect(await screen.findByText('Sem permissão')).toBeTruthy()
  })
})

describe('keys and invalidation (I36)', () => {
  test('each key factory roots at its feature, and the options use its keys', () => {
    expect(workspacesKeys.current()).toEqual(['workspaces', 'current'])
    expect(membersKeys.list()).toEqual(['members', 'list'])
    expect(tagsKeys.list()).toEqual(['tags', 'list'])
    for (const key of [workspacesKeys.all, membersKeys.all, tagsKeys.all]) {
      expect(JSON.stringify(key)).not.toMatch(/slug|organization/i)
    }
  })

  const stale = (client: QueryClient, key: readonly unknown[]) => client.getQueryState(key)?.isInvalidated

  test('a successful rename marks the workspaces queries invalid and leaves the others', async () => {
    const client = new QueryClient()
    client.setQueryData(workspacesKeys.current(), acme)
    client.setQueryData(membersKeys.list(), [])
    client.setQueryData(tagsKeys.list(), [])
    const { result } = renderHook(() => useRenameWorkspace(async ({ name }) => ({ ...acme, name })), {
      wrapper: withClient(client),
    })

    await result.current.mutateAsync({ name: 'Novo' })

    await waitFor(() => expect(stale(client, workspacesKeys.current())).toBe(true))
    expect(client.getQueryData(workspacesKeys.current())).toEqual({ ...acme, name: 'Novo' })
    expect(stale(client, membersKeys.list())).toBe(false)
    expect(stale(client, tagsKeys.list())).toBe(false)
  })

  test('a successful member write marks the members queries invalid and leaves the others', async () => {
    const client = new QueryClient()
    client.setQueryData(membersKeys.list(), [member(4, 'member')])
    client.setQueryData(workspacesKeys.current(), acme)
    const { result } = renderHook(() => useChangeMemberRole(async ({ id, role }) => member(id, role)), {
      wrapper: withClient(client),
    })

    await result.current.mutateAsync({ id: 4, role: 'admin' })

    await waitFor(() => expect(stale(client, membersKeys.list())).toBe(true))
    expect(client.getQueryData(membersKeys.list())).toEqual([member(4, 'admin')])
    expect(stale(client, workspacesKeys.current())).toBe(false)
  })

  test('a successful tag write marks the tags queries invalid and leaves the others', async () => {
    const client = new QueryClient()
    const seed = () => {
      client.setQueryData(tagsKeys.list(), [tag(1, 'Urgente')])
      client.setQueryData(membersKeys.list(), [])
    }
    const create = renderHook(() => useCreateTag(async ({ name, color }) => tag(2, name, color)), {
      wrapper: withClient(client),
    })
    const update = renderHook(() => useUpdateTag(async ({ id }) => tag(id, 'Novo')), { wrapper: withClient(client) })
    const remove = renderHook(() => useRemoveTag(async () => null), { wrapper: withClient(client) })

    const writes = [
      () => create.result.current.mutateAsync({ name: 'Prazo', color: 'red' }),
      () => update.result.current.mutateAsync({ id: 1, changes: { name: 'Novo' } }),
      () => remove.result.current.mutateAsync({ id: 1 }),
    ]
    for (const write of writes) {
      seed()
      await write()
      await waitFor(() => expect(stale(client, tagsKeys.list())).toBe(true))
      expect(stale(client, membersKeys.list())).toBe(false)
    }
  })
})
