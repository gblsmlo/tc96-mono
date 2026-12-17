import type { APIRequestContext } from '@playwright/test'
import { roleSchema } from '@tc96/auth-schemas/access'
import {
  type Account,
  adminTasksPage,
  expect,
  hydrated,
  landedOn,
  newAccount,
  reactHydrated,
  test,
  waitForMail,
} from '../fixtures'

// Journey 7 (#80) through the screens: an owner invites by email on the admin's invitations screen, the email links to
// the web's accept page, the recipient (with no account yet) signs up through it, verifies the email and accepts; the
// admin opens on the inviting organization, with the invitation's role, and the recipient has no organization of its
// own. A member, who may not invite, sees the invitations without the form.
test.use({ storageState: { cookies: [], origins: [] } })

const { admin, member } = roleSchema.enum

let owner: Account
let recipient: Account

test.beforeEach(() => {
  owner = newAccount()
  recipient = newAccount()
})

test.afterEach(async ({ cleanupUser }) => {
  await cleanupUser(owner.email)
  await cleanupUser(recipient.email)
})

const organizationsOf = async (request: APIRequestContext, apiUrl: string) =>
  ((await (await request.get(`${apiUrl}/api/auth/organization/list`)).json()) as unknown[]).length

test(
  'an owner invites on the admin; the recipient signs up through the emailed link, accepts, and joins only that organization, with the role',
  { tag: '@organization' },
  async ({ page, browser, env, signUpThroughApi, createOrganization }) => {
    await signUpThroughApi(owner, page.request)
    const { slug } = await createOrganization(page.request)

    await page.goto(`${env.adminUrl}/invitations`)
    const form = page.getByRole('form', { name: 'Convidar pessoa' })
    const send = form.getByRole('button', { name: 'Enviar convite' })
    await reactHydrated(send)
    await form.getByRole('textbox', { name: 'E-mail' }).fill(recipient.email)
    await form.getByRole('combobox', { name: 'Papel' }).click()
    await page.getByRole('option', { name: 'Administrador' }).click()
    await send.click()
    await expect(form.getByRole('status')).toHaveText(`Convite enviado para ${recipient.email}.`)
    await expect(page.getByRole('table', { name: 'Convites' })).toContainText(recipient.email)

    const { url, role } = await waitForMail('invitation', recipient.email)
    expect(role).toBe(admin)
    expect(new URL(url).origin).toBe(env.webUrl)

    const context = await browser.newContext({ storageState: { cookies: [], origins: [] } })
    try {
      const guest = await context.newPage()
      await guest.goto(url)
      await hydrated(guest)
      await expect(guest.getByRole('heading', { level: 1 })).toHaveText('Você recebeu um convite')
      await guest.getByRole('link', { name: 'Criar conta' }).click()
      await hydrated(guest)
      await guest.getByRole('textbox', { name: 'Nome' }).fill(recipient.name)
      await guest.getByRole('textbox', { name: 'E-mail' }).fill(recipient.email)
      await guest.getByLabel('Senha', { exact: true }).fill(recipient.password)
      await guest.getByLabel('Confirmar senha', { exact: true }).fill(recipient.password)
      await guest.getByRole('button', { name: 'Criar conta' }).click()
      await expect(guest.getByRole('heading', { level: 1, name: 'Confirme seu e-mail' })).toBeVisible()

      // The verification link comes back to the accept page, signed in and verified.
      await guest.goto((await waitForMail('verification', recipient.email)).url)
      await landedOn(guest).toBe(url)
      await expect(guest.getByRole('heading', { level: 1 })).toHaveText(`Convite para ${slug}`)
      await expect(guest.getByText(`${owner.email} convidou você para entrar como administrador.`)).toBeVisible()
      const accept = guest.getByRole('button', { name: 'Aceitar convite' })
      await hydrated(guest)
      await accept.click()

      await landedOn(guest).toMatch(adminTasksPage(env))
      await expect(guest.getByRole('heading', { level: 1, name: 'Tasks' })).toBeVisible()
      const active = await guest.request.get(`${env.apiUrl}/api/auth/organization/get-active-member`)
      expect(await active.json()).toMatchObject({ role: admin })
      expect(await organizationsOf(guest.request, env.apiUrl)).toBe(1)
    } finally {
      await context.close()
    }
  },
)

test(
  'a member sees the pending invitations without the form to invite',
  { tag: '@organization' },
  async ({ page, playwright, env, signUpThroughApi, createOrganization }) => {
    const ownerApi = await playwright.request.newContext({
      baseURL: env.apiUrl,
      extraHTTPHeaders: { origin: env.webUrl },
      storageState: { cookies: [], origins: [] },
    })
    try {
      await signUpThroughApi(owner, ownerApi)
      const { id: organizationId } = await createOrganization(ownerApi)
      const invite = async (email: string, role: typeof admin | typeof member) => {
        const invited = await ownerApi.post('/api/auth/organization/invite-member', {
          data: { email, role, organizationId },
        })
        expect(invited.status(), await invited.text()).toBe(200)
        return String(((await invited.json()) as { id: string | number }).id)
      }
      const invitationId = await invite(recipient.email, member)
      const pending = `e2e+pendente-${crypto.randomUUID()}@example.com`
      await invite(pending, admin)

      await signUpThroughApi(recipient, page.request)
      const accepted = await page.request.post(`${env.apiUrl}/api/auth/organization/accept-invitation`, {
        data: { invitationId },
        headers: { origin: env.webUrl },
      })
      expect(accepted.status(), await accepted.text()).toBe(200)

      await page.goto(`${env.adminUrl}/invitations`)
      await expect(page.getByRole('table', { name: 'Convites' })).toContainText(pending)
      await expect(page.getByRole('form', { name: 'Convidar pessoa' })).toHaveCount(0)
      await expect(page.getByRole('button', { name: `Cancelar o convite de ${pending}` })).toHaveCount(0)
      const refused = await page.request.post(`${env.apiUrl}/api/auth/organization/invite-member`, {
        data: { email: `e2e+recusado-${crypto.randomUUID()}@example.com`, role: member },
        headers: { origin: env.webUrl },
      })
      expect(refused.status()).toBe(403)
    } finally {
      await ownerApi.dispose()
    }
  },
)
