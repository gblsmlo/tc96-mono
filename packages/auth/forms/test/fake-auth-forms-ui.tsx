import { mock } from 'bun:test'
import type { AuthClient, AuthClientResponse, AuthFeedbackToast, SignUpClientResponse } from '@tc96/auth-actions'
import { createContext, type InputHTMLAttributes, type ReactNode, useContext, useId } from 'react'
import type { AuthFormsUi } from '../src/auth-forms-ui'

// Like a COSS Field, the fake one ties its label to its control: it provides an id that FieldLabel takes as `htmlFor`
// and the inputs as `id`, so a test finds a field by its label (`getByLabelText`).
const FieldIdContext = createContext<string | undefined>(undefined)

/** The id of the enclosing fake `Field`, for an injected input of a test (`PasswordInput`, a text `Input`). */
export const useFieldId = () => useContext(FieldIdContext)

function FakeField({ invalid, name, children }: { invalid?: boolean; name?: string; children: ReactNode }) {
  return (
    <FieldIdContext value={useId()}>
      <div data-invalid={invalid ? '' : undefined} data-name={name}>
        {children}
      </div>
    </FieldIdContext>
  )
}

function FakeFieldLabel({ children }: { children: ReactNode }) {
  return <label htmlFor={useFieldId()}>{children}</label>
}

function FakeInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input id={useFieldId()} {...props} />
}

/**
 * The consumer's UI made of native elements: `Field` forwards `invalid` as `data-invalid` and `name` as `data-name`
 * and labels its control (`FieldLabel` `htmlFor` = `Input` `id`),
 * `FieldError` renders its children (with `match` as `data-match`, and its `id`), `Button` forwards `loading` as
 * `data-loading`, and `notify` records every toast. Built per test.
 */
export const fakeUi = (overrides: Partial<AuthFormsUi> = {}) => {
  const ui = {
    Form: ({ children, ...props }) => <form {...props}>{children}</form>,
    Field: FakeField,
    FieldLabel: FakeFieldLabel,
    FieldError: ({ id, match, children }) => (
      <p data-match={match ? '' : undefined} id={id}>
        {children}
      </p>
    ),
    Input: FakeInput,
    Button: ({ loading, type, children }) => (
      <button data-loading={loading ? '' : undefined} type={type}>
        {children}
      </button>
    ),
    notify: mock((_toast: AuthFeedbackToast) => {}),
    ...overrides,
  } satisfies AuthFormsUi
  return ui
}

/**
 * A Better Auth client double: each call records its input and resolves to `response` (`{ error: null }`), and
 * `signUp.email` to `signUp` when given (`{ data: { token: null }, error: null }` for an account that waits for its
 * email to be verified).
 */
export const fakeAuthClient = (
  response: AuthClientResponse = { error: null },
  signUp: SignUpClientResponse = response,
) => {
  const client = {
    signIn: { email: mock(async (_input: { email: string; password: string }) => response) },
    signUp: {
      email: mock(async (_input: { name: string; email: string; password: string; callbackURL?: string }) => signUp),
    },
    signOut: mock(async () => response),
    getSession: mock(async () => ({ data: null, error: null })),
    requestPasswordReset: mock(async (_input: { email: string; redirectTo?: string }) => response),
    resetPassword: mock(async (_input: { newPassword: string; token?: string }) => response),
  } satisfies AuthClient
  return client
}

/** The field container (`Field`) of `name`. */
export const fieldOf = (name: string) => {
  const field = document.querySelector(`[data-name="${name}"]`)
  if (!(field instanceof HTMLElement)) throw new Error(`no Field named ${name}`)
  return field
}
