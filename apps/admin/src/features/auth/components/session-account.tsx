import type { User } from '@tc96/users/contract'
import { SignOutButton } from './sign-out-button'

/** The signed-in account in the admin shell: who is in, and the way out. */
export function SessionAccount({ user, signInUrl }: { user: Pick<User, 'name'>; signInUrl: string }) {
  return (
    <>
      <span>{user.name}</span>
      <SignOutButton signInUrl={signInUrl} />
    </>
  )
}
