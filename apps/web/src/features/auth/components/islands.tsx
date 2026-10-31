import { authClient } from '../lib/auth-client'
import { LoginForm } from './login-form'
import { SignupForm } from './signup-form'

// The pages hydrate these: an Astro island can only receive serializable props, so the real client
// is bound here and the forms stay testable with a fake one.

type IslandProps = { adminUrl: string }

export function LoginIsland({ adminUrl }: IslandProps) {
  return <LoginForm adminUrl={adminUrl} client={authClient} />
}

export function SignupIsland({ adminUrl }: IslandProps) {
  return <SignupForm adminUrl={adminUrl} client={authClient} />
}
