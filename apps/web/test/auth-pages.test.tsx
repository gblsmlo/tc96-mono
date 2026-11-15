import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, type Mock, mock, spyOn, test } from 'bun:test'
import * as authForms from '@tc96/auth-forms'
import { render, screen } from '@testing-library/react'
import type { ComponentProps, ComponentType } from 'react'
import { env } from '../src/env'

// The auth pages rendered with Testing Library, under the StrictMode of the @tc96/test-kit preload, with a fake session
// in place of the Better Auth client. Each form the pages mount is the real one, wrapped to record the props the page
// gives it (the client, `notifySuccess`, `onSuccess`).

type SignedInSession = { data: unknown; isPending: boolean }
const PENDING: SignedInSession = { data: null, isPending: true }
const SIGNED_OUT: SignedInSession = { data: null, isPending: false }
const SIGNED_IN: SignedInSession = { data: { user: { id: '1' }, session: { id: 's' } }, isPending: false }

let session = PENDING
const authClient = { useSession: mock(() => session) }

type FormProps = ComponentProps<typeof authForms.SignInForm> | ComponentProps<typeof authForms.SignUpForm>
const formProps: FormProps[] = []
// Taken before `mock.module` replaces the module (Bun updates a module already imported in place).
const real = { ...authForms }
const recording =
  <TProps extends FormProps>(Form: ComponentType<TProps>) =>
  (props: TProps) => {
    formProps.push(props)
    return <Form {...props} />
  }

mock.module('../src/features/auth/lib/auth-client', () => ({ authClient }))
mock.module('@tc96/auth-forms', () => ({
  ...real,
  SignInForm: recording(real.SignInForm),
  SignUpForm: recording(real.SignUpForm),
}))
const { SignInPage, SignUpPage } = await import('../src/features/auth')

const WEB = 'http://web.test:3000'
const HOME = `${env.PUBLIC_ADMIN_URL}/`
const USERS = `${env.PUBLIC_ADMIN_URL}/users?limit=20&offset=0`
const STATUS = 'Verificando sua sessão…'

// The redirect of useRedirectSignedIn waits one task (a cancellable timer, ADR-0009): a test lets it run before it
// counts the calls.
const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0))
const visit = (path: string) => window.history.replaceState(null, '', path)
const withRedirect = (path: string, redirect: string) => `${path}?${new URLSearchParams({ redirect })}`

// redirectTo (@tc96/auth-actions) leaves through window.location.assign: the spy keeps happy-dom from navigating.
let assign: Mock<Location['assign']>

beforeAll(() => {
  // happy-dom starts on about:blank, where history.replaceState cannot set a path: the web's origin first.
  ;(window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL(`${WEB}/`)
})

afterAll(() => {
  mock.restore()
})

beforeEach(() => {
  assign = spyOn(window.location, 'assign').mockImplementation(() => {})
  formProps.length = 0
  session = PENDING
})

afterEach(() => {
  assign.mockRestore()
})

const pages = [
  { name: 'SignInPage', Page: SignInPage, path: '/sign-in', link: 'Crie uma', other: '/sign-up' },
  { name: 'SignUpPage', Page: SignUpPage, path: '/sign-up', link: 'Entrar', other: '/sign-in' },
] as const

describe.each(pages)('$name', ({ Page, path, link, other }) => {
  test('while the session is pending, holds the form behind a status and does not redirect', async () => {
    visit(path)
    render(<Page />)
    await nextTask()

    expect(screen.getByRole('status').textContent).toBe(STATUS)
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(formProps).toHaveLength(0)
    expect(assign).not.toHaveBeenCalled()
  })

  test('signed in: never mounts the form and sends the visitor to the admin home, once', async () => {
    session = SIGNED_IN
    visit(path)
    render(<Page />)
    await nextTask()

    expect(screen.getByRole('status').textContent).toBe(STATUS)
    expect(formProps).toHaveLength(0)
    expect(assign).toHaveBeenCalledTimes(1)
    expect(assign).toHaveBeenCalledWith(HOME)
  })

  test('the session resolving to signed in: the form never flashes between the status and the redirect', async () => {
    visit(path)
    const { rerender } = render(<Page />)
    await nextTask()
    session = SIGNED_IN
    rerender(<Page />)
    await nextTask()

    expect(screen.getByRole('status')).toBeDefined()
    expect(formProps).toHaveLength(0)
    expect(assign).toHaveBeenCalledTimes(1)
  })

  test('signed out: mounts the form with the web client and without the success toast, and links to the other page', async () => {
    session = SIGNED_OUT
    visit(path)
    render(<Page />)
    await nextTask()

    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.getAllByRole('textbox').length).toBeGreaterThan(0)
    const props = formProps.at(-1)
    expect(props?.client).toBe(authClient as unknown as FormProps['client'])
    // onSuccess navigates away (window.location.assign): the page unloads in the same tick, so a success toast would
    // never show (#76). The failure toast stays.
    expect(props?.notifySuccess).toBe(false)
    expect(screen.getByRole('link', { name: link }).getAttribute('href')).toBe(other)
    expect(assign).not.toHaveBeenCalled()

    props?.onSuccess?.()
    expect(assign).toHaveBeenCalledTimes(1)
    expect(assign).toHaveBeenCalledWith(HOME)
  })

  test('a valid ?redirect=: a signed-in visitor goes back to that admin URL', async () => {
    session = SIGNED_IN
    visit(withRedirect(path, USERS))
    render(<Page />)
    await nextTask()

    expect(assign).toHaveBeenCalledTimes(1)
    expect(assign).toHaveBeenCalledWith(USERS)
  })

  test('a valid ?redirect=: the form returns to it on success, and the link to the other page carries it', async () => {
    session = SIGNED_OUT
    visit(withRedirect(path, USERS))
    render(<Page />)
    await nextTask()

    const href = screen.getByRole('link', { name: link }).getAttribute('href') ?? ''
    expect(href).toBe(withRedirect(other, USERS))
    formProps.at(-1)?.onSuccess?.()
    expect(assign).toHaveBeenCalledWith(USERS)
  })

  test.each(['//evil.example', 'https://evil.example'])(
    '?redirect=%s: lands on the admin home and is not carried',
    async (redirect) => {
      session = SIGNED_IN
      visit(withRedirect(path, redirect))
      const { unmount } = render(<Page />)
      await nextTask()
      expect(assign).toHaveBeenCalledTimes(1)
      expect(assign).toHaveBeenCalledWith(HOME)
      unmount()

      session = SIGNED_OUT
      assign.mockClear()
      render(<Page />)
      await nextTask()
      expect(screen.getByRole('link', { name: link }).getAttribute('href')).toBe(other)
      formProps.at(-1)?.onSuccess?.()
      expect(assign).toHaveBeenCalledWith(HOME)
    },
  )
})
