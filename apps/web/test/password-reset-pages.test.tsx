import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, type Mock, mock, spyOn, test } from 'bun:test'
import { authFeedback, NETWORK_ERROR_MESSAGE } from '@tc96/auth-actions'
import { createAuthClient } from '@tc96/auth-hooks'
import { act, fireEvent, render, screen } from '@testing-library/react'
import type { ReactElement } from 'react'
import { hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { env } from '../src/env'

// The password reset pages (`/forgot-password`, `/reset-password`) rendered with Testing Library, under the StrictMode
// of the @tc96/test-kit preload. The forms are the real ones of @tc96/auth-forms, with the web's @tc96/ui; the Better
// Auth client is a double whose calls go to `client`, a fake by default and a real client held by the test in the
// build and hydration tests. No test of this file reaches the network.

type ClientResponse = { data?: unknown; error?: { code?: string; message?: string; status?: number } | null }
type ResetClient = {
  requestPasswordReset: (input: { email: string; redirectTo?: string }) => Promise<ClientResponse>
  resetPassword: (input: { newPassword: string; token?: string }) => Promise<ClientResponse>
}

const fakeClient = () => ({
  requestPasswordReset: mock(async (_input: { email: string; redirectTo?: string }): Promise<ClientResponse> => ({
    data: { status: true },
    error: null,
  })),
  resetPassword: mock(async (_input: { newPassword: string; token?: string }): Promise<ClientResponse> => ({
    data: { status: true },
    error: null,
  })),
})

let fake = fakeClient()
let client: ResetClient = fake
const authClient = {
  requestPasswordReset: (input: { email: string; redirectTo?: string }) => client.requestPasswordReset(input),
  resetPassword: (input: { newPassword: string; token?: string }) => client.resetPassword(input),
}

mock.module('../src/features/auth/lib/auth-client', () => ({ authClient }))
const { ForgotPasswordPage, ResetPasswordPage } = await import('../src/features/auth')

const WEB = 'http://web.test:3000'
const ADMIN_USERS = `${env.PUBLIC_ADMIN_URL}/users?limit=20&offset=0`
const TOKEN = 'reset-token-0123456789'
const NEUTRAL = authFeedback.requestPasswordReset.success.description
const INVALID_LINK = 'Este link é inválido ou expirou. Peça um novo.'
const OPENING = 'Abrindo o link…'
const LOADING = 'Carregando…'
const SENT_TITLE = authFeedback.requestPasswordReset.success.title
// The class of the screen's focus, never written whole here: the web's Tailwind scans apps/web/test too.
const FOCUS_OUTLINE_HIDDEN = ['focus', ['outline', 'hidden'].join('-')].join(':')

const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0))
/** Lets tasks run until `done()` holds, for up to 5 s: called inside `act`, so what they update stays inside it. */
const until = async (done: () => boolean, timeout = 5_000) => {
  const deadline = Date.now() + timeout
  while (!done()) {
    if (Date.now() > deadline) throw new Error('until: the condition did not hold in time')
    await nextTask()
  }
}
const settle = (done: () => boolean) => act(() => until(done))
const visit = (path: string) => window.history.replaceState(null, '', path)
const here = () => `${window.location.pathname}${window.location.search}${window.location.hash}`

let assign: Mock<Location['assign']>

const realFetch = globalThis.fetch
const networkCalls: string[] = []
const refuseNetwork = (async (input: RequestInfo | URL) => {
  const url = input instanceof Request ? input.url : String(input)
  networkCalls.push(url)
  throw new Error(`password-reset-pages.test.tsx: a real network request to ${url}; route it through customFetchImpl`)
}) as unknown as typeof fetch

beforeAll(() => {
  ;(window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL(`${WEB}/`)
  globalThis.fetch = refuseNetwork
})

afterAll(() => {
  globalThis.fetch = realFetch
  mock.restore()
})

beforeEach(() => {
  assign = spyOn(window.location, 'assign').mockImplementation(() => {})
  fake = fakeClient()
  client = fake
})

afterEach(() => {
  assign.mockRestore()
  const made = networkCalls.splice(0)
  expect(made).toEqual([])
})

const typeInto = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const submit = (button: string) => {
  const form = screen.getByRole('button', { name: button }).closest('form')
  if (!form) throw new Error(`no form around the button ${button}`)
  fireEvent.submit(form)
}

describe('ForgotPasswordPage', () => {
  test('renders the email form, no status, and a link back to sign in', async () => {
    visit('/forgot-password')
    render(<ForgotPasswordPage />)
    await act(nextTask)

    expect(screen.getByRole('heading', { level: 1, name: 'Esqueceu a senha?' })).toBeDefined()
    expect(screen.getByLabelText('Email')).toBeDefined()
    expect(screen.getByRole('button', { name: 'Enviar link' })).toBeDefined()
    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.getByRole('link', { name: 'Entrar' }).getAttribute('href')).toBe('/sign-in')
  })

  test('success: asks for the link to the web’s /reset-password, then shows the neutral "confira seu e-mail" screen, without navigating', async () => {
    visit('/forgot-password')
    render(<ForgotPasswordPage />)
    await act(nextTask)
    typeInto('Email', '  ana@example.com ')
    submit('Enviar link')
    await settle(() => screen.queryByText(NEUTRAL) !== null)

    expect(fake.requestPasswordReset).toHaveBeenCalledTimes(1)
    expect(fake.requestPasswordReset).toHaveBeenCalledWith({
      email: 'ana@example.com',
      redirectTo: `${WEB}/reset-password`,
    })
    // The header follows the screen, with the family's title of the flow; the old prompt is gone.
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(SENT_TITLE)
    expect(screen.queryByText(/Informe o e-mail da sua conta/)).toBeNull()
    const screenStatus = screen.getByRole('status')
    expect(screenStatus.textContent).toContain(NEUTRAL)
    // The form left with its submit button: the focus goes to the screen, so the status is read out, with no outline
    // of its own (it is not interactive; forced colors still repaint the transparent one).
    expect(document.activeElement).toBe(screenStatus)
    expect(screenStatus.className.split(' ')).toContain(FOCUS_OUTLINE_HIDDEN)
    expect(screen.queryByRole('button', { name: 'Enviar link' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Voltar para entrar' }).getAttribute('href')).toBe('/sign-in')
    expect(screen.queryByRole('link', { name: 'Entrar' })).toBeNull()
    await act(nextTask)
    expect(assign).not.toHaveBeenCalled()
  })

  test('"Usar outro e-mail" brings the form back, with the header and the focus on the email, to ask again', async () => {
    visit('/forgot-password')
    render(<ForgotPasswordPage />)
    await act(nextTask)
    typeInto('Email', 'ana@exmaple.com')
    submit('Enviar link')
    await settle(() => screen.queryByText(NEUTRAL) !== null)

    act(() => fireEvent.click(screen.getByRole('button', { name: 'Usar outro e-mail' })))
    await act(nextTask)

    expect(screen.getByRole('heading', { level: 1, name: 'Esqueceu a senha?' })).toBeDefined()
    expect(screen.queryByText(NEUTRAL)).toBeNull()
    expect(document.activeElement).toBe(screen.getByLabelText('Email'))
    typeInto('Email', 'ana@example.com')
    submit('Enviar link')
    await settle(() => screen.queryByText(NEUTRAL) !== null)

    expect(fake.requestPasswordReset).toHaveBeenCalledTimes(2)
    expect(fake.requestPasswordReset.mock.calls[1]?.[0]).toMatchObject({ email: 'ana@example.com' })
    expect(assign).not.toHaveBeenCalled()
  })

  test('failure: keeps the form, shows the family’s message, and does not navigate', async () => {
    fake.requestPasswordReset.mockImplementation(async () => ({
      error: { code: 'INVALID_REDIRECT_URL', message: 'Invalid redirectURL', status: 403 },
    }))
    visit('/forgot-password')
    render(<ForgotPasswordPage />)
    await act(nextTask)
    typeInto('Email', 'ana@example.com')
    submit('Enviar link')
    await settle(() => screen.queryByText('O endereço de retorno não é permitido. Fale com o suporte.') !== null)

    expect(screen.getByRole('button', { name: 'Enviar link' })).toBeDefined()
    expect(screen.queryByText(NEUTRAL)).toBeNull()
    expect(assign).not.toHaveBeenCalled()
  })

  test('an invalid email never reaches the api', async () => {
    visit('/forgot-password')
    render(<ForgotPasswordPage />)
    await act(nextTask)
    typeInto('Email', 'not-an-email')
    submit('Enviar link')
    await act(nextTask)

    expect(fake.requestPasswordReset).not.toHaveBeenCalled()
    expect(screen.queryByText(NEUTRAL)).toBeNull()
  })

  test('carries a valid ?redirect= on its links back to sign in', async () => {
    const carried = `/sign-in?${new URLSearchParams({ redirect: ADMIN_USERS })}`
    visit(`/forgot-password?${new URLSearchParams({ redirect: ADMIN_USERS })}`)
    render(<ForgotPasswordPage />)
    await act(nextTask)
    expect(screen.getByRole('link', { name: 'Entrar' }).getAttribute('href')).toBe(carried)

    typeInto('Email', 'ana@example.com')
    submit('Enviar link')
    await settle(() => screen.queryByText(NEUTRAL) !== null)
    expect(screen.getByRole('link', { name: 'Voltar para entrar' }).getAttribute('href')).toBe(carried)
  })
})

describe('ResetPasswordPage', () => {
  test('reads the token from the URL, drops it from the address bar with replaceState, and never renders it', async () => {
    visit(`/reset-password?token=${TOKEN}`)
    const replace = spyOn(window.history, 'replaceState')
    const push = spyOn(window.history, 'pushState')
    try {
      const { container } = render(<ResetPasswordPage />)
      await act(nextTask)

      expect(screen.getByLabelText('Nova senha')).toBeDefined()
      expect(here()).toBe('/reset-password')
      // Once: the second setup of StrictMode keeps the token it read, it does not read the cleaned URL again.
      expect(replace).toHaveBeenCalledTimes(1)
      expect(push).not.toHaveBeenCalled()
      expect(container.innerHTML).not.toContain(TOKEN)
      for (const link of screen.getAllByRole('link')) expect(link.getAttribute('href') ?? '').not.toContain(TOKEN)
    } finally {
      replace.mockRestore()
      push.mockRestore()
    }
  })

  test('keeps the other params and the hash when it drops the token', async () => {
    visit(`/reset-password?utm=mail&token=${TOKEN}#top`)
    render(<ResetPasswordPage />)
    await act(nextTask)

    expect(screen.getByLabelText('Nova senha')).toBeDefined()
    expect(here()).toBe('/reset-password?utm=mail#top')
  })

  test('success: sets the new password with the token, then goes to /sign-in with the success flag, once', async () => {
    visit(`/reset-password?token=${TOKEN}`)
    render(<ResetPasswordPage />)
    await act(nextTask)
    typeInto('Nova senha', 'a-new-password-1')
    submit('Redefinir senha')
    await settle(() => assign.mock.calls.length > 0)

    expect(fake.resetPassword).toHaveBeenCalledTimes(1)
    expect(fake.resetPassword).toHaveBeenCalledWith({ newPassword: 'a-new-password-1', token: TOKEN })
    expect(assign).toHaveBeenCalledTimes(1)
    expect(assign).toHaveBeenCalledWith('/sign-in?reset=done')
  })

  test('a token the api refuses (expired or used): the invalid-link state, with a link to ask for a new one', async () => {
    fake.resetPassword.mockImplementation(async () => ({
      error: { code: 'INVALID_TOKEN', message: 'Invalid token', status: 400 },
    }))
    visit(`/reset-password?token=${TOKEN}`)
    render(<ResetPasswordPage />)
    await act(nextTask)
    typeInto('Nova senha', 'a-new-password-1')
    submit('Redefinir senha')
    await settle(() => screen.queryByRole('link', { name: 'Pedir um novo link' }) !== null)

    expect(screen.getByRole('alert').textContent).toContain(INVALID_LINK)
    expect(screen.getByRole('link', { name: 'Pedir um novo link' }).getAttribute('href')).toBe('/forgot-password')
    expect(screen.queryByLabelText('Nova senha')).toBeNull()
    expect(assign).not.toHaveBeenCalled()
  })

  test('a failure that is not the token (no connection): keeps the form and its message, and does not navigate', async () => {
    fake.resetPassword.mockImplementation(async () => {
      throw new TypeError('Failed to fetch')
    })
    visit(`/reset-password?token=${TOKEN}`)
    render(<ResetPasswordPage />)
    await act(nextTask)
    typeInto('Nova senha', 'a-new-password-1')
    submit('Redefinir senha')
    await settle(() => screen.queryByText(NETWORK_ERROR_MESSAGE) !== null)

    expect(screen.getByLabelText('Nova senha')).toBeDefined()
    expect(screen.queryByRole('link', { name: 'Pedir um novo link' })).toBeNull()
    expect(assign).not.toHaveBeenCalled()
  })

  test.each([
    ['no token', '/reset-password'],
    ['an empty token', '/reset-password?token='],
    ['the api’s ?error=INVALID_TOKEN', '/reset-password?error=INVALID_TOKEN'],
  ])('%s: the invalid-link state, no form, and the api is never called', async (_name, path) => {
    visit(path)
    render(<ResetPasswordPage />)
    await act(nextTask)

    expect(screen.getByRole('alert').textContent).toContain(INVALID_LINK)
    expect(screen.queryByLabelText('Nova senha')).toBeNull()
    expect(here()).toBe('/reset-password')
    expect(fake.resetPassword).not.toHaveBeenCalled()
    expect(assign).not.toHaveBeenCalled()
  })
})

// The build renders each page to HTML (no URL, `client:load` on a static site) and the browser hydrates it: the first
// render in the browser must match. The api is a real Better Auth client whose requests go through `customFetchImpl`,
// held until the test answers, never the network.
describe('the build HTML and its hydration', () => {
  let root: Root | undefined
  let container: HTMLElement | undefined

  afterEach(() => {
    act(() => root?.unmount())
    container?.remove()
    root = undefined
    container = undefined
  })

  const heldClient = () => {
    const requests: Request[] = []
    let answer: () => void = () => {}
    const released = new Promise<void>((resolve) => {
      answer = resolve
    })
    const real = createAuthClient({
      baseURL: env.PUBLIC_API_URL,
      fetchOptions: {
        customFetchImpl: async (input, init) => {
          requests.push(new Request(input, init))
          await released
          return Response.json({ status: true })
        },
      },
    })
    return { real, requests, answer: () => answer() }
  }

  /** Hydrates `html` with `page`, failing on a mismatch or on any `console.error` until `after` has run. */
  const hydrate = async (html: string, page: ReactElement, after: () => Promise<void>) => {
    const errors = spyOn(console, 'error')
    const recoverable = mock((_error: unknown) => {})
    try {
      const host = document.createElement('div')
      host.innerHTML = html
      document.body.append(host)
      container = host
      await act(async () => {
        root = hydrateRoot(host, page, { onRecoverableError: recoverable })
        await nextTask()
      })
      expect(recoverable).not.toHaveBeenCalled()
      expect(errors).not.toHaveBeenCalled()
      await after()
      expect(errors).not.toHaveBeenCalled()
    } finally {
      errors.mockRestore()
    }
  }

  test('/forgot-password: the HTML holds a status, no form and no URL; it hydrates, shows the form and asks for the link through the api', async () => {
    const { real, requests, answer } = heldClient()
    client = real
    visit('/forgot-password')
    const bare = renderToString(<ForgotPasswordPage />)
    visit(`/forgot-password?${new URLSearchParams({ redirect: ADMIN_USERS })}`)
    const html = renderToString(<ForgotPasswordPage />)

    expect(html).toBe(bare)
    // No live form before hydration: its native submit (a GET with no method) would put the email in the URL.
    expect(html).toContain(LOADING)
    expect(html).not.toContain('<form')
    expect(html).not.toContain('<input')
    expect(html).not.toContain('reset-password')
    expect(html).not.toContain('users')

    await hydrate(html, <ForgotPasswordPage />, async () => {
      const host = container as HTMLElement
      expect(host.textContent).not.toContain(LOADING)
      expect(host.querySelector('form')).not.toBeNull()
      const email = host.querySelector('input[type="email"]') as HTMLInputElement
      fireEvent.change(email, { target: { value: 'ana@example.com' } })
      fireEvent.submit(host.querySelector('form') as HTMLFormElement)
      await act(() => until(() => requests.length > 0))
      expect(host.textContent).not.toContain(NEUTRAL)
      await act(async () => {
        answer()
        await until(() => (host.textContent ?? '').includes(NEUTRAL))
      })
    })

    const [request] = requests
    expect(request?.url).toBe(`${env.PUBLIC_API_URL}/api/auth/request-password-reset`)
    expect(await request?.json()).toEqual({ email: 'ana@example.com', redirectTo: `${WEB}/reset-password` })
    expect(assign).not.toHaveBeenCalled()
  })

  test('/reset-password: the HTML holds a status, no token and no form; after hydration the form, the token in the body only', async () => {
    const { real, requests, answer } = heldClient()
    client = real
    visit('/reset-password')
    const bare = renderToString(<ResetPasswordPage />)
    visit(`/reset-password?token=${TOKEN}`)
    const html = renderToString(<ResetPasswordPage />)

    expect(html).toBe(bare)
    expect(html).toContain(OPENING)
    expect(html).not.toContain(TOKEN)
    expect(html).not.toContain('<form')
    expect(html).not.toContain('<input')

    await hydrate(html, <ResetPasswordPage />, async () => {
      const host = container as HTMLElement
      // After hydration, the effect read the token and dropped it from the address bar.
      expect(here()).toBe('/reset-password')
      expect(host.textContent).not.toContain(OPENING)
      expect(host.innerHTML).not.toContain(TOKEN)
      const password = host.querySelector('input[autocomplete="new-password"]') as HTMLInputElement
      fireEvent.change(password, { target: { value: 'a-new-password-1' } })
      fireEvent.submit(host.querySelector('form') as HTMLFormElement)
      await act(() => until(() => requests.length > 0))
      await act(async () => {
        answer()
        await until(() => assign.mock.calls.length > 0)
      })
    })

    const [request] = requests
    expect(request?.url).toBe(`${env.PUBLIC_API_URL}/api/auth/reset-password`)
    expect(await request?.json()).toEqual({ newPassword: 'a-new-password-1', token: TOKEN })
    expect(assign).toHaveBeenCalledTimes(1)
    expect(assign).toHaveBeenCalledWith('/sign-in?reset=done')
  })
})
