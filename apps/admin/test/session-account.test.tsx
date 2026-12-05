import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { SessionAccount } from '../src/features/auth/components/session-account'

// Rendered to HTML (the admin has no DOM preload): the first state of the account menu, before any click.

describe('SessionAccount', () => {
  test('names the signed-in user and offers "Sair", enabled and with no alert', () => {
    const html = renderToStaticMarkup(
      <SessionAccount signInUrl="http://web.test:3000/sign-in" user={{ name: 'Ada' }} />,
    )
    expect(html).toContain('Ada')
    expect(html).toContain('>Sair</button>')
    expect(html).not.toMatch(/\sdisabled(=|\s|>)/)
    expect(html).not.toContain('role="alert"')
  })
})
