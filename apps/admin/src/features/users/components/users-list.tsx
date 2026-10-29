import { Link } from '@tanstack/react-router'
import type { UserPage } from '@tc96/users/contract'

type UsersListProps = { page: UserPage; limit: number; offset: number }

/**
 * One page of users, with links to each user and to the previous and next page. It receives the
 * page and renders it: where the data comes from is the route's business (REACT-ARCH-09).
 */
export function UsersList({ page, limit, offset }: UsersListProps) {
  return (
    <section>
      <p data-testid="users-total">{page.total} usuários</p>
      <ul data-testid="users">
        {page.items.map((user) => (
          <li key={user.id}>
            <Link to="/users/$id" params={{ id: String(user.id) }}>
              {user.name}
            </Link>{' '}
            · {user.email}
          </li>
        ))}
      </ul>
      <nav style={{ display: 'flex', gap: 8 }}>
        {offset > 0 && (
          <Link to="/users" search={{ limit, offset: Math.max(0, offset - limit) }}>
            Anterior
          </Link>
        )}
        {page.hasMore && (
          <Link to="/users" search={{ limit, offset: offset + limit }}>
            Próxima
          </Link>
        )}
      </nav>
    </section>
  )
}
