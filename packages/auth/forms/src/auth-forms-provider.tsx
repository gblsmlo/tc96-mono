import { createContext, type ReactNode, useContext } from 'react'
import type { AuthFormsUi } from './auth-forms-ui'

const AuthFormsUiContext = createContext<AuthFormsUi | null>(null)

/** Injects the consumer's UI into `SignInForm` and `SignUpForm` below it. Keep `ui` stable (a module constant). */
export function AuthFormsProvider({ ui, children }: { ui: AuthFormsUi; children: ReactNode }) {
  return <AuthFormsUiContext value={ui}>{children}</AuthFormsUiContext>
}

/** The UI injected by the nearest `AuthFormsProvider`; throws outside one. */
export function useAuthFormsUi(): AuthFormsUi {
  const ui = useContext(AuthFormsUiContext)
  if (!ui) throw new Error('useAuthFormsUi: wrap the form in <AuthFormsProvider ui={...}>')
  return ui
}
