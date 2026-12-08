import { describe, expect, test } from 'bun:test'
import { createMemoryHistory, createRootRoute, createRouter, RouterContextProvider } from '@tanstack/react-router'
import { renderToStaticMarkup } from 'react-dom/server'
import { NAVIGATION, SETTINGS_BACK, SETTINGS_NAVIGATION } from '../src/config/navigation'
import { AdminShell } from '../src/layouts/admin-shell'

// Rendered to HTML (the admin has no DOM preload) inside a bare router at the path the visitor is on.

const shellAt = (path: string) => {
  const router = createRouter({
    routeTree: createRootRoute(),
    history: createMemoryHistory({ initialEntries: [path] }),
  })
  return renderToStaticMarkup(
    <RouterContextProvider router={router}>
      <AdminShell
        onSignOut={() => {}}
        sections={NAVIGATION}
        settings={{ sections: SETTINGS_NAVIGATION, backTo: SETTINGS_BACK }}
        user={{ name: 'Ada', email: 'ada@example.com' }}
      >
        <p>tela</p>
      </AdminShell>
    </RouterContextProvider>,
  )
}

describe('AdminShell', () => {
  test('on an app page, the sidebar lists the sections and the account, around the screen', () => {
    const html = shellAt('/tasks')
    expect(html).toContain('data-variant="floating"')
    expect(html).toContain('href="/tasks"')
    expect(html).toContain('href="/documents"')
    expect(html).toContain('Ada')
    expect(html).not.toContain('href="/users"')
    expect(html).toContain('<p>tela</p>')
  })

  test('on a settings page, the sidebar is the settings navigation with the way back', () => {
    const html = shellAt('/users')
    expect(html).toContain('href="/users"')
    expect(html).toContain('Membros')
    expect(html).toContain('Voltar ao app')
    expect(html).toContain(`href="${SETTINGS_BACK}"`)
    expect(html).not.toContain('href="/documents"')
  })
})
