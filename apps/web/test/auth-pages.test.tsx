import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, type Mock, mock, spyOn, test } from 'bun:test'
import * as authForms from '@tc96/auth-forms'
import { createAuthClient } from '@tc96/auth-hooks'
import { act, fireEvent, render, screen } from '@testing-library/react'
import type { ComponentProps, ComponentType } from 'react'
import { hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { env } from '../src/env'

// The auth pages rendered with Testing Library, under the StrictMode of the @tc96/test-kit preload, with a fake session
// in place of the Better Auth client. Each form the pages mount is the real one, wrapped to record the props the page
// gives it (the client, `notifySuccess`, `onSuccess`).

type SignedInSession = { data: unknown; isPending: boolean }
const PENDING: SignedInSession = { data: null, isPending: true }
const SIGNED_OUT: SignedInSession = { data: null, isPending: false }
const SIGNED_IN: SignedInSession = { data: { user: { id: '1' }, session: { id: 's' } }, isPending: false }

let session = PENDING
// The fake session by default; the hydration tests swap in the `useSession` of a real Better Auth client.
let useSessionOf: () => SignedInSession = () => session
type ClientAnswer = { data?: unknown; error?: { code?: string; message?: string; status?: number } | null }
const SIGNED_UP: ClientAnswer = { data: { token: 'session-token' }, error: null }
// Better Auth's answer to a sign-up under `requireEmailVerification`: the user exists, no session was opened.
const SIGNED_UP_UNVERIFIED: ClientAnswer = { data: { token: null }, error: null }
const authClient = {
  useSession: mock(() => useSessionOf()),
  // Called only by the tests that submit a form: what the api answers, set per test.
  signIn: { email: mock(async (_input: unknown): Promise<ClientAnswer> => ({ data: null, error: null })) },
  signUp: { email: mock(async (_input: unknown): Promise<ClientAnswer> => SIGNED_UP) },
}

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
/** Lets tasks run until `done()` holds, for up to 5 s: called inside `act`, so what they update stays inside it. */
const until = async (done: () => boolean, timeout = 5_000) => {
  const deadline = Date.now() + timeout
  while (!done()) {
    if (Date.now() > deadline) throw new Error('until: the condition did not hold in time')
    await nextTask()
  }
}
const visit = (path: string) => window.history.replaceState(null, '', path)
const withRedirect = (path: string, redirect: string) => `${path}?${new URLSearchParams({ redirect })}`

// redirectTo (@tc96/auth-actions) leaves through window.location.assign: the spy keeps happy-dom from navigating.
let assign: Mock<Location['assign']>

// No test of this file reaches the network: every request of a Better Auth client goes through its `customFetchImpl`
// (`heldClient`). Anything that falls back to the global fetch is recorded, rejected at once (the same on every
// machine, whatever its DNS does with api.test), and fails the test in `afterEach`.
const realFetch = globalThis.fetch
const networkCalls: string[] = []
const refuseNetwork = (async (input: RequestInfo | URL) => {
  const url = input instanceof Request ? input.url : String(input)
  networkCalls.push(url)
  throw new Error(`auth-pages.test.tsx: a real network request to ${url}; route it through customFetchImpl`)
}) as unknown as typeof fetch

beforeAll(() => {
  // happy-dom starts on about:blank, where history.replaceState cannot set a path: the web's origin first.
  ;(window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL(`${WEB}/`)
  globalThis.fetch = refuseNetwork
})

afterAll(() => {
  globalThis.fetch = realFetch
  mock.restore()
})

beforeEach(() => {
  assign = spyOn(window.location, 'assign').mockImplementation(() => {})
  authClient.signIn.email.mockReset()
  authClient.signIn.email.mockImplementation(async () => ({ data: null, error: null }))
  authClient.signUp.email.mockReset()
  authClient.signUp.email.mockImplementation(async () => SIGNED_UP)
  formProps.length = 0
  session = PENDING
  useSessionOf = () => session
})

afterEach(() => {
  assign.mockRestore()
  const made = networkCalls.splice(0)
  expect(made).toEqual([])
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

const typeInto = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const submit = (button: string) => {
  const form = screen.getByRole('button', { name: button }).closest('form')
  if (!form) throw new Error(`no form around the button ${button}`)
  fireEvent.submit(form)
}
/** Lets tasks run inside `act` until `done()` holds. */
const settle = (done: () => boolean) => act(() => until(done))
const here = () => `${window.location.pathname}${window.location.search}`

describe('SignInPage: password reset and email verification', () => {
  test('links to /forgot-password, carrying a valid ?redirect=', async () => {
    session = SIGNED_OUT
    visit('/sign-in')
    const { unmount } = render(<SignInPage />)
    await nextTask()
    expect(screen.getByRole('link', { name: 'Esqueceu a senha?' }).getAttribute('href')).toBe('/forgot-password')
    unmount()

    visit(withRedirect('/sign-in', USERS))
    render(<SignInPage />)
    await nextTask()
    expect(screen.getByRole('link', { name: 'Esqueceu a senha?' }).getAttribute('href')).toBe(
      withRedirect('/forgot-password', USERS),
    )
  })

  test('?reset=done: says the password changed, then drops the flag from the address bar and keeps ?redirect=', async () => {
    session = SIGNED_OUT
    visit(`${withRedirect('/sign-in', USERS)}&reset=done`)
    render(<SignInPage />)
    await act(nextTask)

    expect(screen.getByText('Senha redefinida')).toBeDefined()
    expect(screen.getByText('Sua senha foi alterada. Entre com a nova senha.')).toBeDefined()
    expect(here()).toBe(withRedirect('/sign-in', USERS))
    expect(screen.getAllByRole('textbox').length).toBeGreaterThan(0)
    formProps.at(-1)?.onSuccess?.()
    expect(assign).toHaveBeenCalledWith(USERS)
  })

  test('without ?reset=done, says nothing about a reset', async () => {
    session = SIGNED_OUT
    visit('/sign-in')
    render(<SignInPage />)
    await act(nextTask)
    expect(screen.queryByText('Senha redefinida')).toBeNull()
  })

  test('an email not verified yet (EMAIL_NOT_VERIFIED): the failure toast tells the visitor to open the emailed link, and the page stays', async () => {
    authClient.signIn.email.mockImplementation(async () => ({
      error: { code: 'EMAIL_NOT_VERIFIED', message: 'Email not verified', status: 403 },
    }))
    session = SIGNED_OUT
    visit('/sign-in')
    render(<SignInPage />)
    await act(nextTask)
    typeInto('Email', 'ana@example.com')
    typeInto('Senha', 'a-password-1')
    submit('Entrar')
    await settle(() => screen.queryByText(/Confirme seu e-mail antes de entrar/) !== null)

    expect(authClient.signIn.email).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Falha ao entrar')).toBeDefined()
    expect(screen.getByText('Confirme seu e-mail antes de entrar. Abra o link que enviamos para você.')).toBeDefined()
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeDefined()
    await act(nextTask)
    expect(assign).not.toHaveBeenCalled()
  })
})

describe('SignUpPage: email verification', () => {
  const signUpProps = () => formProps.at(-1) as ComponentProps<typeof authForms.SignUpForm> | undefined
  const VERIFY = 'Se este e-mail puder ser usado, enviamos um link para confirmá-lo. Confira sua caixa de entrada.'

  test('the verification link lands where the session would go: the admin home, or the valid ?redirect=', async () => {
    session = SIGNED_OUT
    visit('/sign-up')
    const { unmount } = render(<SignUpPage />)
    await nextTask()
    expect(signUpProps()?.callbackURL).toBe(HOME)
    unmount()

    visit(withRedirect('/sign-up', USERS))
    render(<SignUpPage />)
    await nextTask()
    expect(signUpProps()?.callbackURL).toBe(USERS)

    visit(withRedirect('/sign-up', '//evil.example'))
    render(<SignUpPage />)
    await nextTask()
    expect(signUpProps()?.callbackURL).toBe(HOME)
  })

  test('verification required: the "confira seu e-mail" screen takes the focus and links back to sign in; nothing navigates', async () => {
    authClient.signUp.email.mockImplementation(async () => SIGNED_UP_UNVERIFIED)
    session = SIGNED_OUT
    visit(withRedirect('/sign-up', USERS))
    render(<SignUpPage />)
    await act(nextTask)
    typeInto('Nome', 'Ana')
    typeInto('Email', 'ana@example.com')
    typeInto('Senha', 'a-password-1')
    submit('Criar conta')
    await settle(() => screen.queryByRole('link', { name: 'Voltar para entrar' }) !== null)

    expect(authClient.signUp.email).toHaveBeenCalledTimes(1)
    expect(authClient.signUp.email.mock.calls[0]?.[0]).toMatchObject({ email: 'ana@example.com', callbackURL: USERS })
    // The header follows the screen, in the family's wording (the title of the verification toast too).
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Confirme seu e-mail')
    expect(screen.queryByText('Crie sua conta para começar a usar a plataforma.')).toBeNull()
    const status = screen.getByRole('status')
    expect(status.textContent).toContain(VERIFY)
    expect(document.activeElement).toBe(status)
    expect(screen.queryByRole('button', { name: 'Criar conta' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Voltar para entrar' }).getAttribute('href')).toBe(
      withRedirect('/sign-in', USERS),
    )
    // The footer's link to sign in left with the form: one way back.
    expect(screen.queryByRole('link', { name: 'Entrar' })).toBeNull()
    // `onSuccess` never runs in this branch: nothing navigates, not even one task later.
    await act(nextTask)
    expect(assign).not.toHaveBeenCalled()
  })

  test('a session opened on sign-up (no verification on the server): onSuccess goes to the target, as before', async () => {
    session = SIGNED_OUT
    visit('/sign-up')
    render(<SignUpPage />)
    await act(nextTask)
    typeInto('Nome', 'Ana')
    typeInto('Email', 'ana@example.com')
    typeInto('Senha', 'a-password-1')
    submit('Criar conta')
    await settle(() => assign.mock.calls.length > 0)

    expect(assign).toHaveBeenCalledWith(HOME)
    expect(screen.queryByRole('link', { name: 'Voltar para entrar' })).toBeNull()
  })

  test('onVerificationRequired alone shows the screen and never navigates', async () => {
    session = SIGNED_OUT
    visit('/sign-up')
    render(<SignUpPage />)
    await act(nextTask)
    act(() => signUpProps()?.onVerificationRequired?.())
    await act(nextTask)

    expect(screen.getByRole('status').textContent).toContain(VERIFY)
    expect(screen.getByRole('link', { name: 'Voltar para entrar' }).getAttribute('href')).toBe('/sign-in')
    expect(assign).not.toHaveBeenCalled()
  })
})

// The build renders each page to HTML (no session, `client:load` on a static site) and the browser hydrates it. With
// the `useSession` of a real Better Auth client, whose server snapshot is its initial state (`isPending: true`), the
// HTML holds the status and no form, and the first render in the browser matches it: no hydration mismatch. The
// session arrives only after hydration, through `customFetchImpl` in place of the api.
describe.each(pages)('$name: the build HTML and its hydration', ({ Page, path }) => {
  const SIGNED_IN_ANSWER = {
    session: { id: 's', userId: '1', token: 't', expiresAt: '2099-01-01T00:00:00.000Z' },
    user: { id: '1', email: 'ana@example.com', name: 'Ana', emailVerified: true },
  }
  let root: Root | undefined
  let container: HTMLElement | undefined

  afterEach(() => {
    act(() => root?.unmount())
    container?.remove()
    root = undefined
    container = undefined
  })

  /**
   * A real Better Auth client whose every request goes through `customFetchImpl`, never the network: it records the
   * URL and holds the answer (the signed-in session) until `answer()`. Even a client that only renders to a string
   * needs it: `useSession` reads the store with `store.get()`, which mounts it for a moment (nanostores), and its mount
   * starts a `get-session` request.
   */
  const heldClient = () => {
    const answered: string[] = []
    let answer: () => void = () => {}
    const released = new Promise<void>((resolve) => {
      answer = resolve
    })
    const client = createAuthClient({
      baseURL: env.PUBLIC_API_URL,
      fetchOptions: {
        customFetchImpl: async (input, init) => {
          answered.push(new Request(input, init).url)
          await released
          return Response.json(SIGNED_IN_ANSWER)
        },
      },
    })
    return { client, answered, answer: () => answer() }
  }

  test('the HTML depends on no URL: target and the carried ?redirect= are never in the first render', () => {
    const { client } = heldClient()
    useSessionOf = () => client.useSession()
    visit(path)
    const bare = renderToString(<Page />)
    visit(withRedirect(path, USERS))
    const asked = renderToString(<Page />)

    expect(asked).toBe(bare)
    expect(asked).not.toContain('users')
  })

  test('holds no form, hydrates without a mismatch, then sends the signed-in visitor to ?redirect=', async () => {
    // The api's answer waits for the test: it is released inside `act`, so every state update it causes (the session,
    // then the redirect one task later) runs inside `act`, whatever the speed of the machine.
    const { client, answered, answer } = heldClient()
    useSessionOf = () => client.useSession()
    visit(withRedirect(path, USERS))
    const html = renderToString(<Page />)

    expect(html).toContain(STATUS)
    expect(html).not.toContain('<form')
    expect(html).not.toContain('<input')

    // Recorded for the whole test, not filtered: a hydration mismatch, and any update outside `act`, fail it.
    const errors = spyOn(console, 'error')
    const recoverable = mock((_error: unknown) => {})
    try {
      const host = document.createElement('div')
      host.innerHTML = html
      document.body.append(host)
      container = host
      await act(async () => {
        root = hydrateRoot(host, <Page />, { onRecoverableError: recoverable })
        // The session store starts its fetch a few microtasks after mounting: let it reach the held answer here.
        await until(() => answered.length > 0)
      })

      expect(recoverable).not.toHaveBeenCalled()
      expect(errors).not.toHaveBeenCalled()
      expect(host.querySelector('[role="status"]')?.textContent).toBe(STATUS)
      expect(assign).not.toHaveBeenCalled()

      await act(async () => {
        answer()
        await until(() => assign.mock.calls.length > 0)
      })

      expect(errors).not.toHaveBeenCalled()
    } finally {
      errors.mockRestore()
    }

    expect(answered.some((url) => url.endsWith('/api/auth/get-session'))).toBe(true)
    expect(assign).toHaveBeenCalledTimes(1)
    expect(assign).toHaveBeenCalledWith(USERS)
    expect(formProps).toHaveLength(0)
    expect(container?.querySelector('form')).toBeNull()
  })
})
