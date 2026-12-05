import { expect, test as teardown } from '../fixtures'
import { sessionUser } from '../session-user'

// Runs after every project that depends on `setup`: the session user leaves the e2e database with its sessions.
teardown('removes the session user', async ({ cleanupUser, findUser, request, env }) => {
  await cleanupUser(sessionUser.email)
  expect(await findUser(sessionUser.email)).toBeUndefined()

  const signIn = await request.post(`${env.apiUrl}/api/auth/sign-in/email`, {
    data: { email: sessionUser.email, password: sessionUser.password },
    headers: { origin: env.webUrl },
  })
  expect(signIn.status()).toBe(401)
})
