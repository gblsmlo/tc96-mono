import { describe, expect, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRootRoute, createRouter, RouterContextProvider } from '@tanstack/react-router'
import { renderToStaticMarkup } from 'react-dom/server'
import { UserEditForm, UserEmail } from '../src/features/users/components/user-edit-form'

// The edit form, rendered to HTML (the admin has no DOM preload): the email is text, never a field, since
// PATCH /users/:id takes no email (AUTHZ-01, gap L3b). The form's Link needs a router and its save a query client, so
// a bare one of each is provided.

const user = {
  id: 2,
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  emailVerified: false,
  image: null,
  createdAt: new Date(0),
  updatedAt: new Date(0),
}

const renderForm = () => {
  const router = createRouter({ routeTree: createRootRoute(), history: createMemoryHistory() })
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <RouterContextProvider router={router}>
        <UserEditForm user={user} />
      </RouterContextProvider>
    </QueryClientProvider>,
  )
}

describe('UserEmail', () => {
  test('shows the email as text, with the note that only the person changes it', () => {
    expect(renderToStaticMarkup(<UserEmail email={user.email} />)).toBe(
      '<dl data-testid="user-email"><dt>E-mail</dt><dd>ada@example.com</dd>' +
        '<dd>O e-mail só pode ser trocado pela própria pessoa.</dd></dl>',
    )
  })
})

describe('UserEditForm', () => {
  test('shows the email read-only and offers no email field, while the name stays editable', () => {
    const html = renderForm()
    expect(html).toContain('<dd>ada@example.com</dd>')
    expect(html).toContain('O e-mail só pode ser trocado pela própria pessoa.')
    expect(html).not.toContain('type="email"')
    expect(html).not.toContain('value="ada@example.com"')
    expect(html).toContain('value="Ada Lovelace"')
  })
})
