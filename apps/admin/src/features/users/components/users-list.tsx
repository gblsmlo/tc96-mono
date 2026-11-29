import { Link } from '@tanstack/react-router'
import type { UserPage } from '@tc96/users/contract'
import { vocabulary } from '../../../config/vocabulary'

type UsersListProps = { page: UserPage; limit: number; offset: number }

/**
 * One page of users, with links to each user and to the previous and next page. It renders the page it receives;
 * where the page comes from is the route's business.
 */
export function UsersList({ page, limit, offset }: UsersListProps) {
  return (
    <section className="space-y-4">
      <p className="text-muted-foreground text-sm" data-testid="users-total">
        {vocabulary.users.total(page.total)}
      </p>
      <ul className="space-y-2" data-testid="users">
        {page.items.map((user) => (
          <li key={user.id}>
            <Link params={{ id: String(user.id) }} to="/users/$id">
              {user.name}
            </Link>{' '}
            · {user.email}
          </li>
        ))}
      </ul>
      <nav className="flex gap-3">
        {offset > 0 ? (
          <Link search={{ limit, offset: Math.max(0, offset - limit) }} to="/users">
            {vocabulary.users.previous}
          </Link>
        ) : null}
        {page.hasMore ? (
          <Link search={{ limit, offset: offset + limit }} to="/users">
            {vocabulary.users.next}
          </Link>
        ) : null}
      </nav>
    </section>
  )
}
