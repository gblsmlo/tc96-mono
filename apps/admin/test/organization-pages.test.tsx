import { describe, expect, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRootRoute, createRouter, RouterContextProvider } from '@tanstack/react-router'
import { roleSchema } from '@tc96/auth-schemas/access'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { NAVIGATION, SETTINGS_BACK, SETTINGS_NAVIGATION } from '../src/config/navigation'
import { InvitationsPage } from '../src/features/organization/pages/invitations-page'
import { MembersPage } from '../src/features/organization/pages/members-page'
import { OnboardingPage } from '../src/features/organization/pages/onboarding-page'
import { AdminShell } from '../src/layouts/admin-shell'

// The organization screens, rendered to HTML (the admin has no DOM preload) inside a bare router and a query client.

const { owner, admin, member } = roleSchema.enum

const inRouter = (page: ReactNode, path = '/') => {
  const router = createRouter({
    routeTree: createRootRoute(),
    history: createMemoryHistory({ initialEntries: [path] }),
  })
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <RouterContextProvider router={router}>{page}</RouterContextProvider>
    </QueryClientProvider>,
  )
}

const pending = {
  id: '3',
  email: 'convidada@example.com',
  role: admin,
  status: 'pending',
  expiresAt: '2026-12-18T12:00:00Z',
}

describe('OnboardingPage', () => {
  test('asks only for the name of the organization, never says "Sem permissão"', () => {
    const html = inRouter(<OnboardingPage />, '/onboarding')
    expect(html).toContain('Crie a sua organização')
    expect(html).toContain('Nome da organização')
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*>Criar organização<\/button>/)
    expect(html).not.toContain('Sem permissão')
  })
})

describe('InvitationsPage', () => {
  test('an owner or an admin gets the invite form and a cancel button on each pending invitation', () => {
    for (const role of [owner, admin]) {
      const html = inRouter(<InvitationsPage result={{ invitations: [pending], role }} />)
      expect(html).toContain('aria-label="Convidar pessoa"')
      expect(html).toContain('convidada@example.com')
      expect(html).toContain('Administrador')
      expect(html).toContain('aria-label="Cancelar o convite de convidada@example.com"')
    }
  })

  test('a member sees the pending invitations, with neither the form nor a cancel button', () => {
    const html = inRouter(<InvitationsPage result={{ invitations: [pending], role: member }} />)
    expect(html).toContain('convidada@example.com')
    expect(html).not.toContain('aria-label="Convidar pessoa"')
    expect(html).not.toContain('Cancelar o convite')
  })

  test('says so when no invitation is pending', () => {
    expect(inRouter(<InvitationsPage result={{ invitations: [], role: owner }} />)).toContain(
      'Nenhum convite pendente.',
    )
  })

  test('a 403 is the no-permission page, with its reason', () => {
    const html = inRouter(<InvitationsPage result={{ forbidden: true, reason: 'no-organization' }} />)
    expect(html).toContain('Sem permissão')
    expect(html).not.toContain('aria-label="Convidar pessoa"')
  })
})

describe('MembersPage', () => {
  const members = [
    { id: '11', name: 'Ana', email: 'ana@example.com', role: owner },
    { id: '12', name: 'Bea', email: 'bea@example.com', role: member },
  ]

  test('an owner or an admin changes the role of and removes everyone but themself', () => {
    for (const role of [owner, admin]) {
      const html = inRouter(<MembersPage result={{ members, self: { id: '11', role } }} />)
      expect(html).toContain('Ana (você)')
      expect(html).toContain('aria-label="Papel de Bea"')
      expect(html).toContain('aria-label="Remover Bea da organização"')
      expect(html).not.toContain('aria-label="Papel de Ana"')
      expect(html).not.toContain('aria-label="Remover Ana da organização"')
    }
  })

  test('a member sees every member and their role, with no control', () => {
    const html = inRouter(<MembersPage result={{ members, self: { id: '12', role: member } }} />)
    expect(html.match(/data-testid="member-row"/g)).toHaveLength(2)
    expect(html).toContain('Proprietário')
    expect(html).not.toContain('aria-label="Papel de')
    expect(html).not.toContain('aria-label="Remover')
  })

  test('a 403 is the no-permission page', () => {
    const html = inRouter(<MembersPage result={{ forbidden: true, reason: 'missing-permission' }} />)
    expect(html).toContain('Sem permissão')
  })
})

describe('AdminShell: the organizations', () => {
  const shell = (organizations: Parameters<typeof AdminShell>[0]['organizations']) =>
    inRouter(
      <AdminShell
        onSignOut={() => {}}
        organizations={organizations}
        sections={NAVIGATION}
        settings={{ sections: SETTINGS_NAVIGATION, backTo: SETTINGS_BACK }}
        user={{ name: 'Ada', email: 'ada@example.com' }}
      >
        <p>tela</p>
      </AdminShell>,
      '/tasks',
    )
  const handlers = { onSwitch: () => {}, onCreate: () => {} }
  // The switch is a menu, beside the account menu; its label is a tooltip, which a server render does not draw.
  const menus = (html: string) => html.split('aria-haspopup="menu"').length - 1

  test('shows the active organization at the top of the sidebar, with the switch to the others', () => {
    const html = shell({
      items: [
        { id: '1', name: 'Acme' },
        { id: '2', name: 'Globex' },
      ],
      activeId: '2',
      ...handlers,
    })
    expect(html).toContain('<span class="truncate font-medium">Globex</span>')
    expect(menus(html)).toBe(2)
  })

  test('with no organization yet, shows the brand and no switch', () => {
    const html = shell({ items: [], activeId: null, ...handlers })
    expect(html).toContain('<span class="truncate font-medium">tc96</span>')
    expect(menus(html)).toBe(1)
  })
})
