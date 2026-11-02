import { afterEach, describe, expect, test } from 'bun:test'
import { cleanup, render, screen, within } from '@testing-library/react'
import { SidebarProvider } from '@tc96/ui/sidebar'
import { ProfilePage, settingsNavigation, ShellNav, workspaceNavigation } from '../src/features/shell'

afterEach(cleanup)

const user = { name: 'Ana Souza', email: 'ana@example.com' }

describe('settings nav (C131)', () => {
  test('lists exactly the five entries, in order, and nothing client-specific', () => {
    render(
      <SidebarProvider>
        <ShellNav groups={settingsNavigation('acme')} label="Configurações" pathname="/acme/settings/profile" />
      </SidebarProvider>,
    )

    const links = within(screen.getByRole('navigation', { name: 'Configurações' })).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual(['Perfil', 'Preferências', 'Workspace', 'Membros', 'Tags'])
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/acme/settings/profile',
      '/acme/settings/preferences',
      '/acme/settings/workspace',
      '/acme/settings/members',
      '/acme/settings/tags',
    ])
    expect(links[0]?.getAttribute('aria-current')).toBe('page')
    expect(links[1]?.getAttribute('aria-current')).toBeNull()
  })

  test('the profile shows name and e-mail as text, with no input', () => {
    const { container } = render(<ProfilePage user={user} />)

    expect(screen.getByText('Ana Souza')).toBeTruthy()
    expect(screen.getByText('ana@example.com')).toBeTruthy()
    expect(container.querySelector('input, textarea, select, button, [contenteditable]')).toBeNull()
  })
})

describe('workspace nav', () => {
  test('reaches tasks, agenda, notes and documents', () => {
    render(
      <SidebarProvider>
        <ShellNav groups={workspaceNavigation('acme')} pathname="/acme/tasks" />
      </SidebarProvider>,
    )

    const links = within(screen.getByRole('navigation', { name: 'Navegação principal' })).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual(['Tarefas', 'Agenda', 'Notas', 'Documentos'])
    expect(links[0]?.getAttribute('aria-current')).toBe('page')
  })
})
