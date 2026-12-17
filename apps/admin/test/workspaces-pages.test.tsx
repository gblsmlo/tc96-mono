import { describe, expect, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRootRoute, createRouter, RouterContextProvider } from '@tanstack/react-router'
import { platformRoleSchema, roleSchema } from '@tc96/auth-schemas/access'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { PlatformUsersPage } from '../src/features/platform/pages/platform-users-page'
import { WorkspacesPage } from '../src/features/workspaces/pages/workspaces-page'

// The workspaces and the platform screens, rendered to HTML (the admin has no DOM preload) inside a bare router and a
// query client.

const { owner, admin, member } = roleSchema.enum

const inRouter = (page: ReactNode) => {
  const router = createRouter({ routeTree: createRootRoute(), history: createMemoryHistory({ initialEntries: ['/'] }) })
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <RouterContextProvider router={router}>{page}</RouterContextProvider>
    </QueryClientProvider>,
  )
}

const ana = { userId: '1', name: 'Ana', email: 'ana@example.com' }
const bia = { userId: '2', name: 'Bia', email: 'bia@example.com' }
const view = (role: (typeof roleSchema.enum)[keyof typeof roleSchema.enum]) => ({
  workspaces: [
    { id: '8', name: 'Comercial', members: [ana] },
    { id: '9', name: 'Diretoria', members: null },
  ],
  people: [ana, bia],
  self: { userId: '1', role },
})

describe('WorkspacesPage', () => {
  test('an owner or an admin gets the create form, and on each workspace renaming, deleting, putting in and taking out', () => {
    for (const role of [owner, admin]) {
      const html = inRouter(<WorkspacesPage result={view(role)} />)
      expect(html).toContain('aria-label="Criar workspace"')
      expect(html).toContain('aria-label="Novo nome de Comercial"')
      expect(html).toContain('aria-label="Apagar o workspace Comercial"')
      expect(html).toContain('aria-label="Pessoa para pôr em Comercial"')
      expect(html).toContain('aria-label="Tirar Ana de Comercial"')
      expect(html).toContain('Ana (você)')
    }
  })

  test('a member sees the workspaces and their members, with no control', () => {
    const html = inRouter(<WorkspacesPage result={view(member)} />)
    expect(html).toContain('Comercial')
    expect(html).toContain('Diretoria')
    expect(html).toContain('Ana (você)')
    for (const control of ['Criar workspace', 'Novo nome de', 'Apagar o workspace', 'Pessoa para pôr em', 'Tirar Ana'])
      expect(html).not.toContain(control)
  })

  test('a workspace the person is not in says so, instead of a member list', () => {
    const html = inRouter(<WorkspacesPage result={view(member)} />)
    expect(html).toContain('Você não está neste workspace')
  })

  test('without an active organization the page is "Sem permissão", with the reason', () => {
    const html = inRouter(<WorkspacesPage result={{ forbidden: true, reason: 'no-organization' }} />)
    expect(html).toContain('Sem permissão')
    expect(html).toContain('Só quem faz parte da organização vê os workspaces dela.')
  })
})

describe('PlatformUsersPage', () => {
  const users = [
    { id: '1', name: 'Ana', email: 'ana@example.com', role: platformRoleSchema.enum.admin, banned: false },
    { id: '2', name: 'Bob', email: 'bob@example.com', role: platformRoleSchema.enum.user, banned: false },
    { id: '3', name: 'Cid', email: 'cid@example.com', role: platformRoleSchema.enum.user, banned: true },
  ]

  test('the platform admin sees every user, bans the active ones and unbans the banned, never themself', () => {
    const html = inRouter(<PlatformUsersPage result={{ users, selfId: '1' }} />)
    expect(html).toContain('Ana (você)')
    expect(html).toContain('Admin da plataforma')
    expect(html).toContain('aria-label="Banir Bob"')
    expect(html).toContain('aria-label="Desbanir Cid"')
    expect(html).not.toContain('aria-label="Banir Ana"')
  })

  test('anyone else gets "Sem permissão", which names the platform, not the organization', () => {
    const html = inRouter(<PlatformUsersPage result={{ refused: true }} />)
    expect(html).toContain('Sem permissão')
    expect(html).toContain('Só quem administra a plataforma vê esta tela.')
    expect(html).not.toContain('ana@example.com')
  })
})
