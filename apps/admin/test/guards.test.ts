import { describe, expect, test } from 'bun:test'
import { isNotFound, isRedirect } from '@tanstack/react-router'
import type { User } from '@tc96/users/contract'
import type { WorkspaceAccess } from '@tc96/workspaces/contract'
import { assertWorkspaceSlug, loginUrl, requireUser, resolveAppContext, resolveOnboarding } from '../src/features/auth'

const WEB_URL = 'http://web.test'
const user = { id: 1, name: 'Ana', email: 'ana@example.com' } as unknown as User
const workspace = { id: 7, slug: 'acme', name: 'Acme' } as unknown as Extract<
  WorkspaceAccess,
  { status: 'ready' }
>['workspace']

function thrown(run: () => unknown): unknown {
  try {
    run()
  } catch (error) {
    return error
  }
  throw new Error('nothing was thrown')
}

function redirectHref(run: () => unknown): string | undefined {
  const error = thrown(run)
  expect(isRedirect(error)).toBe(true)
  return (error as { options: { href?: string } }).options.href
}

describe('requireUser (C117)', () => {
  test('without a user it redirects to login, remembering the path and its query', () => {
    expect(redirectHref(() => requireUser(null, '/tasks?q=a', WEB_URL))).toBe(
      `${WEB_URL}/login?redirect=%2Ftasks%3Fq%3Da`,
    )
  })

  test('the root path is remembered as %2F', () => {
    expect(redirectHref(() => requireUser(undefined, '/', WEB_URL))).toBe(`${WEB_URL}/login?redirect=%2F`)
    expect(loginUrl(WEB_URL, '/')).toBe(`${WEB_URL}/login?redirect=%2F`)
  })

  test('with a user it answers the user', () => {
    expect(requireUser(user, '/', WEB_URL)).toBe(user)
  })
})

describe('resolveAppContext, the guard of _app', () => {
  const ask = (session: Parameters<typeof resolveAppContext>[0]) => () =>
    resolveAppContext(session, { path: '/acme', webUrl: WEB_URL })

  test('a signed-out session goes to login', () => {
    expect(redirectHref(ask({ user: null, access: null }))).toBe(`${WEB_URL}/login?redirect=%2Facme`)
  })

  test('first_access redirects to /onboarding (C119)', () => {
    expect(redirectHref(ask({ user, access: { status: 'first_access' } as WorkspaceAccess }))).toBe('/onboarding')
  })

  test.each(['archived', 'unresolved'] as const)(
    '%s redirects to /no-access and answers no context (C120)',
    (status) => {
      const access = { status } as WorkspaceAccess
      expect(redirectHref(ask({ user, access }))).toBe('/no-access')
    },
  )

  test('ready answers user, workspace and role', () => {
    const access = { status: 'ready', workspace, role: 'owner' } as unknown as WorkspaceAccess
    expect(ask({ user, access })()).toEqual({ user, workspace, role: 'owner' })
  })
})

describe('resolveOnboarding, the guard of /onboarding (C128)', () => {
  const ask = (session: Parameters<typeof resolveOnboarding>[0]) => () =>
    resolveOnboarding(session, { path: '/onboarding', webUrl: WEB_URL })

  test('ready redirects to the workspace home', () => {
    const access = { status: 'ready', workspace, role: 'owner' } as unknown as WorkspaceAccess
    expect(redirectHref(ask({ user, access }))).toBe('/acme')
  })

  test('first_access may see the form', () => {
    expect(ask({ user, access: { status: 'first_access' } as WorkspaceAccess })()).toBeUndefined()
  })

  test.each(['archived', 'unresolved'] as const)('%s redirects to /no-access', (status) => {
    expect(redirectHref(ask({ user, access: { status } as WorkspaceAccess }))).toBe('/no-access')
  })

  test('a signed-out session goes to login', () => {
    expect(redirectHref(ask({ user: null, access: null }))).toBe(`${WEB_URL}/login?redirect=%2Fonboarding`)
  })
})

describe('assertWorkspaceSlug, the $slug echo (C121)', () => {
  test('another slug is not found', () => {
    expect(isNotFound(thrown(() => assertWorkspaceSlug('other', workspace)))).toBe(true)
  })

  test('the session workspace slug passes', () => {
    expect(() => assertWorkspaceSlug('acme', workspace)).not.toThrow()
  })
})
