import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { NoPermission } from '../src/features/users/components/no-permission'

// The 403 state of the users screens (AUTHZ-01), rendered to HTML: the admin has no DOM preload, and the state has no
// effect to run. What it must say, per reason, and that it is the page's content, not an alert.

const render = (reason: Parameters<typeof NoPermission>[0]['reason'], onCheckAgain?: () => void) =>
  renderToStaticMarkup(<NoPermission reason={reason} onCheckAgain={onCheckAgain} />)

describe('NoPermission', () => {
  test('is a page of its own: a main with its h1 and a status, never an alert', () => {
    const html = render('missing-permission')
    expect(html).toStartWith('<main data-testid="no-permission"><h1>Sem permissão</h1>')
    expect(html).toContain('<p role="status">Você não tem permissão para gerenciar usuários.</p>')
    expect(html).not.toContain('role="alert"')
  })

  test('no-organization: asks for an invitation, and offers to check again', () => {
    const html = render('no-organization', () => {})
    expect(html).toContain('Sua conta ainda não faz parte de nenhuma organização.')
    expect(html).toContain('Peça um convite a quem administra uma organização.')
    expect(html).toContain('Verificar de novo')
    expect(html).not.toContain('api')
  })

  test('missing-permission: asks for access, with no check-again button, since only someone else changes a role', () => {
    const html = render('missing-permission', () => {})
    expect(html).toContain('O seu papel na organização ativa não permite gerenciar usuários.')
    expect(html).not.toContain('Verificar de novo')
  })

  test('every reason tells an older session to sign out and in again', () => {
    for (const reason of ['no-organization', 'missing-permission', 'unknown'] as const)
      expect(render(reason)).toContain('saia e entre de novo')
  })

  test('without onCheckAgain, no button even for no-organization', () => {
    expect(render('no-organization')).not.toContain('<button')
  })
})
