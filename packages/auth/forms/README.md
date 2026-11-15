# @tc96/auth-forms

`SignInForm` and `SignUpForm` of the tc96 auth family (ADR-0003), with the consumer's UI injected through `AuthFormsProvider`: the package imports no UI kit (never `@tc96/ui`, `@base-ui/react` or `lucide-react`). It sits on top of the client side of the family (`forms → hooks → actions → schemas`): the form state comes from `@tc96/auth-hooks`, the actions and toasts from `@tc96/auth-actions`, the field validators from `@tc96/auth-schemas/validators`.

One entry, `.`: `AuthFormsProvider`, `useAuthFormsUi`, `SignInForm`, `SignUpForm` and `defaultAuthFormLabels`, with the types `AuthFormsUi`, `AuthFormLabels`, `SignInFormProps` and `SignUpFormProps`.

## Dependencies

`react 19.3.1` and `@tanstack/react-form 1.33.5`, at the versions the whole repository pins, one hoisted copy each. The Better Auth client comes in as a prop (create it with `createAuthClient` of `@tc96/auth-hooks`, which depends on `better-auth`).

`zod` is reached at runtime: the bundle imports the field validators of `@tc96/auth-schemas/validators`, which run on `zod`, a dependency of `schemas`; `forms` declares no `zod` of its own, by decision.

The examples read `import.meta.env.PUBLIC_*`, Astro's convention (the tc96 web); a TanStack Start (Vite) consumer uses `import.meta.env.VITE_*`.

## The UI contract: `AuthFormsUi`

The forms render only what `AuthFormsProvider` injects. The names and props are the ones the COSS components take:

```ts
type AuthFormsUi = {
  Form: ComponentType<{ className?: string; noValidate?: boolean; onSubmit: FormEventHandler; children: ReactNode }>
  Field: ComponentType<{ invalid?: boolean; name?: string; children: ReactNode }>
  FieldLabel: ComponentType<{ children: ReactNode }>
  FieldError: ComponentType<{ match?: boolean; children: ReactNode }>
  Input: ComponentType<InputHTMLAttributes<HTMLInputElement>>
  Button: ComponentType<{ type?: 'submit' | 'button'; loading?: boolean; children: ReactNode }>
  PasswordInput?: ComponentType<InputHTMLAttributes<HTMLInputElement>> // without it, `Input` with type="password"
  notify?: (toast: AuthFeedbackToast) => void // without it, no toast
}
```

- `Form` gets `className="flex flex-col gap-5"`, `noValidate` and the submit handler.
- Each field is a `Field` with `invalid` (it has an error) and `name`, holding a `FieldLabel`, the input and, when invalid, `FieldError match` with the first error.
- The inputs keep the web's attributes: email `type="email"`, `inputMode="email"`, `autoComplete="email"`; name `type="text"`, `autoComplete="name"`; password `autoComplete="current-password"` (sign-in) or `"new-password"` (sign-up), in `PasswordInput` when given, else in `Input` with `type="password"`.
- The submit is `<div className="grid"><Button loading={isSubmitting} type="submit">{label}</Button></div>`.
- `notify` receives an `AuthFeedbackToast` (`{ title, description, type: 'error' | 'success' }`), the shape of COSS `toastManager.add`.

The forms ship those Tailwind classes (`flex`, `flex-col`, `gap-5`, `grid`) in their source, and Tailwind's automatic detection scans only the consuming app's own folder (the Vite root, `apps/<app>`), which `packages/auth/forms/src` lies outside. The consumer's entry stylesheet names the source folder with an `@source` relative to itself, as the tc96 web does in `apps/web/src/styles/globals.css` (from `apps/<app>/src/styles/`; adjust the depth for a stylesheet elsewhere):

```css
@source "../../../../packages/auth/forms/src";
```

Without it, the layout comes out only when another scanned file happens to use the same classes. `apps/web/test/tailwind-sources.test.ts` pins the path and checks that these files alone bring the classes into the web's CSS.

`useAuthFormsUi()` returns the injected `ui`; outside `AuthFormsProvider` it throws `useAuthFormsUi: wrap the form in <AuthFormsProvider ui={...}>`, and so does rendering a form there.

## Usage

Wire your components once, in a module constant (a stable `ui`):

```ts
// features/auth/lib/auth-forms-ui.ts
import type { AuthFormsUi } from '@tc96/auth-forms'
import { Button } from '@tc96/ui/button'
import { Field, FieldError, FieldLabel } from '@tc96/ui/field'
import { Form } from '@tc96/ui/form'
import { Input } from '@tc96/ui/input'
import { toastManager } from '@tc96/ui/toast'
import { PasswordField } from '../../../components/password-field'

export const authFormsUi: AuthFormsUi = {
  Form,
  Field,
  FieldLabel,
  FieldError,
  Input,
  Button,
  PasswordInput: PasswordField,
  notify: (toast) => toastManager.add(toast),
}
```

Then mount the forms inside `AuthFormsProvider`. The form never knows where to go: the page decides in `onSuccess`.

```tsx
// features/auth/pages/sign-in-page.tsx
import { redirectTo } from '@tc96/auth-actions'
import { AuthFormsProvider, SignInForm } from '@tc96/auth-forms'
import { ToastProvider } from '@tc96/ui/toast'
import { authClient } from '../lib/auth-client' // createAuthClient({ baseURL }) of @tc96/auth-hooks
import { authFormsUi } from '../lib/auth-forms-ui'

export function SignInPage() {
  return (
    <ToastProvider>
      <AuthFormsProvider ui={authFormsUi}>
        <SignInForm
          client={authClient}
          notifySuccess={false}
          onSuccess={() => redirectTo(import.meta.env.PUBLIC_ADMIN_URL)}
        />
      </AuthFormsProvider>
    </ToastProvider>
  )
}
```

`SignUpForm` takes the same props, on the sign-up page:

```tsx
<AuthFormsProvider ui={authFormsUi}>
  <SignUpForm
    client={authClient}
    notifySuccess={false}
    onSuccess={() => redirectTo(import.meta.env.PUBLIC_ADMIN_URL)}
  />
</AuthFormsProvider>
```

| Prop | |
| --- | --- |
| `client` | the Better Auth client (`AuthClient` of `@tc96/auth-actions`) |
| `onSuccess()` | after `notify(authFeedback.signIn.success)` (or `signUp.success`), unless `notifySuccess` is `false` |
| `onError?(result)` | after `notify(authFeedback.signIn.failure(result.message))` (or `signUp.failure`), with the failed `AuthResult` |
| `labels?` | a partial of `AuthFormLabels`, merged over the defaults; a key left out (or `undefined`) keeps its default |
| `notifySuccess?` | `true` by default; `false` skips the success toast (the failure toast stays). See below |

On sign-up, an email already registered also shows on the `email` field. The validators (`validateEmail`, `validateName`, `validateRequiredPassword` on sign-in, `validatePassword` on sign-up) run with TanStack Form's `revalidateLogic()`: the errors show after the first submit and revalidate on change.

## The success toast and a navigation

On success the form notifies first and calls `onSuccess` after. When `onSuccess` leaves the page (`redirectTo` is a `window.location.assign`), the page unloads in the same tick and the success toast never shows. Such a page passes `notifySuccess={false}`: the form calls `onSuccess` without the success toast, and a failure still notifies `authFeedback.signIn.failure` (or `signUp.failure`), since the user stays on the page to read it. A consumer that stays on the page after success (a dialog that closes) keeps the default and the toast; the toast shows only while its `ToastProvider` stays mounted, and in the tc96 web each page owns its provider, so leaving the page drops it. The tc96 web passes `false` on both pages.

Decision (issue #76): the opt-out on the form, over moving the success toast to the destination (the admin shows it on its first load after a sign-in). The opt-out is local to the family and the web, and keeps the form's contract for a consumer that stays on the page; the toast at the destination needs the admin to know a session was just opened, which depends on the admin adopting the session (#72), not merged yet. Once it is, the admin may greet the user on arrival without any change here.

## Labels

`defaultAuthFormLabels`, the pt-BR texts of the tc96 web:

| Key | Default |
| --- | --- |
| `email` | `Email` |
| `emailPlaceholder` | `voce@empresa.com` |
| `password` | `Senha` |
| `passwordPlaceholder` | `Sua senha` |
| `newPasswordPlaceholder` | `Crie uma senha` |
| `name` | `Nome` |
| `namePlaceholder` | `Seu nome` |
| `signIn` | `Entrar` |
| `signUp` | `Criar conta` |

```tsx
<SignInForm client={authClient} labels={{ signIn: 'Acessar' }} onSuccess={goToAdmin} />
```

## Development

- A source workspace with no build: the `exports` of the family point at the TypeScript source, and the apps bundle it. `test/entries.test.ts` bundles the entry with the production JSX runtime (`react/jsx-runtime`), as the apps' production builds do.
- `bun test` runs on happy-dom with two preloads of `@tc96/test-kit` from this package's `bunfig.toml`, in this order: `@tc96/test-kit/happy-dom` registers the browser globals with `GlobalRegistrator`, and `@tc96/test-kit/testing-library` renders every `render` under `<StrictMode>` and unmounts what a test rendered (`cleanup` in `afterEach`). StrictMode calls each component twice per render and runs each effect setup, cleanup and setup, so an impure render runs twice and fails a test that asserts on what it writes outside the component (ADR-0009); `test/strict-mode.test.tsx` proves the wrapper is on. Run it from this directory (or `bun run --filter '@tc96/auth-forms' test` from the root): the root `bunfig.toml` has no `[test]` section. The tests render the forms with a fake `ui` of native elements (`test/fake-auth-forms-ui.tsx`) and a fake client, and type and submit with `@testing-library/user-event`.
