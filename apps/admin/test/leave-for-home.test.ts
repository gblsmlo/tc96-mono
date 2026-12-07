import { describe, expect, test } from 'bun:test'
import { isRedirect } from '@tanstack/react-router'
import { leaveForHome } from '../src/features/auth'

// The admin's home decision: the guard of `_authed/` reads the return-to cookie (`takeReturnToFn`) and passes the
// page here. That the cookie is read once is proven in auth-request.test.ts (`takeReturnTo`).

const thrownBy = (run: () => unknown) => {
  try {
    run()
  } catch (error) {
    if (isRedirect(error)) return error.options
    throw error
  }
  throw new Error('expected a redirect')
}

describe('leaveForHome', () => {
  test('with a kept page, redirects to it', () => {
    expect(thrownBy(() => leaveForHome('http://admin.test:4000/tasks?limit=20&offset=0'))).toMatchObject({
      href: 'http://admin.test:4000/tasks?limit=20&offset=0',
    })
  })

  test('without one, redirects to the users list on its first page', () => {
    expect(thrownBy(() => leaveForHome(null))).toMatchObject({ to: '/users', search: { limit: 20, offset: 0 } })
  })
})
