import { SignUpForm } from '../components/sign-up-form'

export function SignUpPage() {
  return (
    <main>
      <h1>Sign up</h1>
      <SignUpForm />
      <p>
        Already have an account? <a href="/sign-in">Sign in</a>
      </p>
    </main>
  )
}
