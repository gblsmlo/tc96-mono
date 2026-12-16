# features/auth (web)

The public auth pages: `/sign-in`, `/sign-up`, `/forgot-password` and `/reset-password`, and the "Sair" control of the signed-in screens.

## Rules

- The pages render the blocks `Login6`, `Signup6`, `ForgotPassword6` and `ResetPassword6` of `@tc96/ui/blocks/auth/*`, installed with `@tc96/cli` (`components.json` at the root).
- `/forgot-password` passes neutral `labels`: the confirmation never says whether the account exists.
- Each page validates the block's values with `@tc96/auth-schemas/validators` (`lib/auth-field-errors.ts`) and calls the framework-free actions of `@tc96/auth-actions` (`signInWithEmail`, `signUpWithEmail`, `requestPasswordReset`, `resetPassword`) on `lib/auth-client.ts`, the `createAuthClient` of `@tc96/auth-hooks`.
- Validation, messages and actions come from the auth family, never from the app.
- No auth page reads or writes `?redirect=`.
- Sign-in and sign-up render `SessionCheck` while `useRedirectSignedIn(authClient, adminHome)` is true. Only that hook leaves for the admin home (`lib/admin-home.ts`), when the session store sees the new session. The page does not navigate on success, so there is one navigation.
- A sign-up that needs email verification shows `CheckEmail` and does not navigate.
- `SignOutButton` ("Sair") calls `signOut` of `@tc96/auth-actions` and then `redirectTo('/sign-in')`; the signed-in pages mount it in the `account` slot of `app-layout.astro`. The api holds one session for web and admin, so this ends both.
- `/reset-password` reads `?token=` in an effect and takes the token out of the address bar.
- Every auth page sends `no-referrer` (`src/layouts/auth-layout.astro`); `test/web-hygiene.test.ts` pins it.
- No page renders a form in the build's HTML, so a submit before hydration never becomes a native `GET` with the password in the URL.
- `src/env.ts` validates `authClientEnv` of `@tc96/auth-schemas/env` and is the only file in `src/**` that reads `import.meta.env.PUBLIC_*`; `test/env-boundary.test.ts` fails on any other.

## Read before changing

- [apps/web/AGENTS.md](../../../AGENTS.md): the rules and commands of the web.
- [packages/auth/AGENTS.md](../../../../../packages/auth/AGENTS.md): the family the pages call.
- [test-cases/authentication/](../../../../../test-cases/README.md): the scenario each page must keep true.
