import { describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { LoginForm } from '../src/features/auth/components/login-form'
import { SignupForm } from '../src/features/auth/components/signup-form'
import type { AuthApi } from '../src/features/auth/lib/errors'

// The server HTML is what a visitor submits before the island hydrates (or when its JS never loads): the
// form must not fall back to a native GET that puts the password in the URL (ASVS 14.2.1).

const client: AuthApi = {
  signIn: { email: async () => ({ error: null }) },
  signUp: { email: async () => ({ error: null }) },
}
const adminUrl = 'http://localhost:4000'

const forms = {
  login: renderToString(<LoginForm adminUrl={adminUrl} client={client} />),
  signup: renderToString(<SignupForm adminUrl={adminUrl} client={client} />),
}

describe.each(Object.entries(forms))('server HTML of the %s form', (_name, html) => {
  test('posts, so a native submit never puts credentials in the query string', () => {
    expect(html).toMatch(/<form[^>]*\smethod="post"/)
  })

  test('renders the submit disabled until the island hydrates', () => {
    expect(html).toMatch(/<button[^>]*\stype="submit"[^>]*\sdisabled=""|<button[^>]*\sdisabled=""[^>]*\stype="submit"/)
  })
})
