# @tc96/auth-hooks

The React hooks of the tc96 auth family: the sign-in, sign-up and password reset form state on [TanStack Form](https://tanstack.com/form), the session, the redirect of a visitor who is already signed in, and the creation of the [Better Auth](https://better-auth.com) React client in one place. It sits between `@tc96/auth-forms` and `@tc96/auth-actions` (`forms → hooks → actions → schemas`).

The hooks never show a toast and never navigate on their own: a form hook calls `onSuccess` or `onError` (or, on sign-up, `onVerificationRequired`), and the consumer decides what to tell and where to go. The one exception is `useRedirectSignedIn`, whose purpose is the redirect. For ready-made forms with your UI injected, use `@tc96/auth-forms`, which builds on these hooks.

One entry, `.`: `createAuthClient`, `useInvitation`, `useSignInForm`, `useSignUpForm`, `useRequestPasswordResetForm`, `useResetPasswordForm`, `useSession` and `useRedirectSignedIn`, with the types `AuthReactClient`, `AuthFormOptions`, `SignUpFormOptions`, `RequestPasswordResetFormOptions`, `ResetPasswordFormOptions`, `AuthFailure`, `SignInFormApi`, `SignUpFormApi`, `RequestPasswordResetFormApi`, `ResetPasswordFormApi`, `SessionClient`, `SignedInSession` and `InvitationState`. Its source imports only `react`, `@tanstack/react-form`, `better-auth/react`, `better-auth/client/plugins` and `@tc96/auth-actions`. It does not declare `@tc96/auth-schemas`, which nothing in `src` imports (T48 of CORE-04); only the example below uses its validators.

## Dependencies

`react 19.3.0`, `@tanstack/react-form 1.33.5` and `better-auth 1.7.14`, at the versions the whole repository pins, one hoisted copy each.

The examples read `import.meta.env.PUBLIC_*`, Astro's convention (the tc96 web); a TanStack Start (Vite) consumer uses `import.meta.env.VITE_*`.

## The client: `createAuthClient`

`createAuthClient({ baseURL })` is Better Auth's own, from `better-auth/react`, with the organization plugin's client (`organizationClient`), so the app creates its client in one place. `AuthReactClient` is its type; it satisfies `AuthClient` and `InvitationClient` of `@tc96/auth-actions`, so the same client goes to the actions, the hooks and the forms.

```ts
// features/auth/lib/auth-client.ts
import { createAuthClient } from '@tc96/auth-hooks'

export const authClient = createAuthClient({ baseURL: import.meta.env.PUBLIC_API_URL })
```

## The invitation: `useInvitation`

`useInvitation(client, invitationId)` reads the invitation for the signed-in recipient once the session is known, and returns `{ state, accept, reject }`. `state` is `loading`, `signed-out` (nothing is read: the recipient signs in or signs up first), `unavailable` (another email, an email not verified, an invitation no longer pending; with the pt-BR `message`), `ready` (`invitation`, `answering`, and `error` when the last answer failed), or `accepted` / `rejected`. `accept()` and `reject()` resolve to whether Better Auth took the answer; the hook never navigates, so the page leaves for the admin after an accept.

## Form hooks

Each takes `{ client, onSuccess?, onError? }` (`AuthFormOptions`), plus its own options below, and returns the TanStack Form API (`SignInFormApi`, `SignUpFormApi`, `RequestPasswordResetFormApi`, `ResetPasswordFormApi`): `form.Field`, `form.Subscribe`, `form.handleSubmit` and the rest. The validation logic is `revalidateLogic()`: put the field validators in `onDynamic`, and the errors show after the first submit and revalidate on change. The values reach the action as typed; the action trims the email (and the name).

```tsx
import { authFeedback, redirectTo } from '@tc96/auth-actions'
import { useSignInForm } from '@tc96/auth-hooks'
import { validateEmail, validateRequiredPassword } from '@tc96/auth-schemas/validators'

function SignIn() {
  const form = useSignInForm({
    client: authClient,
    onSuccess: () => redirectTo(import.meta.env.PUBLIC_ADMIN_URL),
    onError: (result) => toastManager.add(authFeedback.signIn.failure(result.message)),
  })

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
    >
      <form.Field name="email" validators={{ onDynamic: ({ value }) => validateEmail(value) }}>
        {(field) => (
          <input
            type="email"
            value={field.state.value}
            onBlur={field.handleBlur}
            onChange={(event) => field.handleChange(event.target.value)}
          />
        )}
      </form.Field>
      {/* password with validateRequiredPassword, the submit button with form.Subscribe on isSubmitting */}
    </form>
  )
}
```

| Hook | Values | Submit |
| --- | --- | --- |
| `useSignInForm({ client, onSuccess, onError })` | `{ email: '', password: '' }` | `signInWithEmail(client, value)`, then `onSuccess()`, or `onError(result)` with the failed `AuthResult` (`{ ok: false, code?, message }`) |
| `useSignUpForm({ client, onSuccess, onVerificationRequired, onError, callbackURL })` | `{ name: '', email: '', password: '' }` | `signUpWithEmail(client, value, { callbackURL })`, then `onSuccess()` when a session was opened, `onVerificationRequired()` when the account waits for its email to be verified (`verificationRequired`, see `@tc96/auth-actions`), or `onError(result)`; an email already registered (`result.field === 'email'`) also lands on the `email` field, in `errorMap.onSubmit`, so `field.state.meta.errors` shows it |
| `useRequestPasswordResetForm({ client, redirectTo, onSuccess, onError })` | `{ email: '' }` | `requestPasswordReset(client, value, { redirectTo })`, then `onSuccess()` (the same whether the account exists or not) or `onError(result)`; `redirectTo` is the absolute URL of the page that sets the new password |
| `useResetPasswordForm({ client, token, onSuccess, onError })` | `{ password: '' }` | `resetPassword(client, { token, password })`, then `onSuccess()` (no session is opened) or `onError(result)`, with `code: 'INVALID_TOKEN'` for a link unknown, expired or already used; the page reads `token` from its URL and passes it, and a new `token` reaches the next submit |

A credential error never throws: it reaches `onError`, and so does a call that never reached the api (`message: 'Sem conexão com o servidor. Tente de novo.'`, the actions resolve it). On sign-up, a success body with no session token and no `token: null` fails closed and reaches `onError` too. On sign-up, exactly one of `onSuccess`, `onVerificationRequired` and `onError` runs per submit: when verification is required `onSuccess` never runs, even without an `onVerificationRequired`, so a page whose `onSuccess` navigates to the admin does not go there without a session.

The validators of the new forms: `validateEmail` for `useRequestPasswordResetForm`, `validatePassword` for `useResetPasswordForm`.

## Session hooks: `useSession` and `useRedirectSignedIn`

| Hook | Usage |
| --- | --- |
| `useSession(client)` | `const { data, isPending } = useSession(authClient)`: `client.useSession()`, re-rendering when the session changes |
| `useRedirectSignedIn(client, url)` | `const holding = useRedirectSignedIn(authClient, import.meta.env.PUBLIC_ADMIN_URL)`: when there is a session, leaves for `url` with `redirectTo` (`window.location.assign`), once, one task after the render that sees the session (a `setTimeout(…, 0)`, which a browser may clamp in a background tab); the effect's cleanup cancels a redirect that has not run, so unmounting or losing the session first means no redirect, and a new `url` first means one redirect, to the new `url`; returns `isPending \|\| Boolean(data)`, so a sign-in page renders nothing (or a spinner) while it is `true` |

```tsx
function SignInPage() {
  if (useRedirectSignedIn(authClient, import.meta.env.PUBLIC_ADMIN_URL)) return null
  return <SignIn />
}
```

## Development

- A source workspace with no build: the `exports` of the family point at the TypeScript source, and the apps bundle it.
- `bun test` runs on happy-dom with two preloads of `@tc96/test-kit` from this package's `bunfig.toml`, in this order: `@tc96/test-kit/happy-dom` registers the browser globals with `GlobalRegistrator`, and `@tc96/test-kit/testing-library` renders every `renderHook` under `<StrictMode>` and unmounts what a test rendered (`cleanup` in `afterEach`). StrictMode runs each effect setup, cleanup and setup on mount, so an effect without a matching cleanup runs twice and fails a test that asserts on its external effect, as the exact count of `window.location.assign` calls; `test/strict-mode.test.tsx` proves the wrapper is on. Run it from this directory (or `bun run --filter '@tc96/auth-hooks' test` from the root): the root `bunfig.toml` has no `[test]` section. The tests use `@testing-library/react` (`renderHook`, `act`) and a fake client; `window.location.assign` is spied, so no test navigates.
