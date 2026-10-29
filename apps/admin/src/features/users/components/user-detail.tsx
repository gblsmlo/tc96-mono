import { Link } from '@tanstack/react-router'
import type { User } from '@tc96/users/contract'

/**
 * One user. `createdAt` may arrive as a `Date` or as an ISO string, depending on how it was
 * serialized on the way, so it goes through `new Date()` before formatting.
 */
export function UserDetail({ user }: { user: User }) {
  return (
    <main data-testid="user">
      <h1>{user.name}</h1>
      <p>{user.email}</p>
      <p>Desde {new Date(user.createdAt).toLocaleString('pt-BR')}</p>
      <Link to="/users" search={{ limit: 20, offset: 0 }}>
        Voltar para a lista
      </Link>
    </main>
  )
}
