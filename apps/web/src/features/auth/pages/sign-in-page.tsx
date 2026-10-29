import { SignInForm } from '../components/sign-in-form'

export function SignInPage() {
  return (
    <main>
      <h1>Sign in</h1>
      <SignInForm />
      <p>
        No account yet? <a href="/sign-up">Create one</a>
      </p>
    </main>
  )
}
