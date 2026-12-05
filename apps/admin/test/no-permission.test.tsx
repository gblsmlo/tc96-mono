import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { tasksVocabulary } from '../src/features/tasks/vocabulary'
import { NoPermission } from '../src/features/users/components/no-permission'
import { usersVocabulary } from '../src/features/users/vocabulary'

// The 403 content of the users and tasks screens (AUTHZ-01), rendered to HTML: the admin has no DOM preload, and the
// content has no effect to run. What it must say, per reason, and that it is the screen's content, not an alert. The
// title is the error page's, through its workspace layout (test/pages.test.tsx).

const render = (reason: Parameters<typeof NoPermission>[0]['reason'], onCheckAgain?: () => void) =>
  renderToStaticMarkup(
    <NoPermission
      onCheckAgain={onCheckAgain}
      reason={reason}
      statement={usersVocabulary.forbidden}
      subject={usersVocabulary.subject}
    />,
  )

describe('NoPermission', () => {
  test('is the content of an error page: a status, never an alert, and no title or main of its own', () => {
    const html = render('missing-permission')
    expect(html).toContain('<p role="status">Você não tem permissão para gerenciar usuários.</p>')
    expect(html).not.toContain('role="alert"')
    expect(html).not.toContain('<h1')
    expect(html).not.toContain('<main')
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

  test('says what the screen protects: the tasks screen names its own act', () => {
    const html = renderToStaticMarkup(
      <NoPermission
        reason="missing-permission"
        statement={tasksVocabulary.forbidden}
        subject={tasksVocabulary.subject}
      />,
    )
    expect(html).toContain('Você não tem permissão para ver as tasks desta organização.')
    expect(html).toContain('O seu papel na organização ativa não permite ver as tasks.')
  })

  test('every reason tells an older session to sign out and in again', () => {
    for (const reason of ['no-organization', 'missing-permission', 'unknown'] as const)
      expect(render(reason)).toContain('saia e entre de novo')
  })

  test('without onCheckAgain, no button even for no-organization', () => {
    expect(render('no-organization')).not.toContain('<button')
  })
})
