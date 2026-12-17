import type { APIRequestContext } from '@playwright/test'
import { roleSchema } from '@tc96/auth-schemas/access'
import { type Account, expect, newAccount, reactHydrated, test } from '../fixtures'

// An owner creates a workspace on the admin's workspaces screen, puts a member of the organization in it, and sees it
// listed, after a reload too; the member then opens the same screen and sees the workspace with no control.
test.use({ storageState: { cookies: [], origins: [] } })

const { member } = roleSchema.enum

let owner: Account
let colleague: Account

test.beforeEach(() => {
  owner = newAccount()
  colleague = newAccount()
})

test.afterEach(async ({ cleanupUser }) => {
  await cleanupUser(owner.email)
  await cleanupUser(colleague.email)
})

test(
  'an owner creates a workspace, puts a member in it and sees it listed; the member sees it with no control',
  { tag: '@organization' },
  async ({ page, browser, env, signUpThroughApi, createOrganization }) => {
    const tag = crypto.randomUUID().slice(0, 8)
    const name = `Vendas ${tag}`
    await signUpThroughApi(owner, page.request)
    const { id: organizationId } = await createOrganization(page.request)

    const context = await browser.newContext({ storageState: { cookies: [], origins: [] } })
    try {
      const colleaguePage = await context.newPage()
      await signUpThroughApi(colleague, colleaguePage.request)
      await joinAs(colleaguePage.request, page.request, env, organizationId, colleague.email)

      await page.goto(`${env.adminUrl}/workspaces`)
      const form = page.getByRole('form', { name: 'Criar workspace' })
      const create = form.getByRole('button', { name: 'Criar workspace' })
      await reactHydrated(create)
      await form.getByRole('textbox', { name: 'Nome do workspace' }).fill(name)
      await create.click()
      await expect(page.getByRole('status').filter({ hasText: `Workspace ${name} criado.` })).toBeVisible()

      const workspace = page.getByRole('region', { name: `Workspace ${name}` })
      await expect(workspace).toContainText(`${owner.name} (você)`)
      await workspace.getByRole('combobox', { name: `Pessoa para pôr em ${name}` }).click()
      await page.getByRole('option', { name: `${colleague.name} (${colleague.email})` }).click()
      await workspace.getByRole('button', { name: 'Pôr no workspace' }).click()
      await expect(page.getByRole('status').filter({ hasText: `${colleague.name} entrou em ${name}.` })).toBeVisible()
      await expect(workspace).toContainText(colleague.email)

      await page.reload()
      await expect(page.getByRole('region', { name: `Workspace ${name}` })).toContainText(colleague.email)

      await colleaguePage.goto(`${env.adminUrl}/workspaces`)
      const seen = colleaguePage.getByRole('region', { name: `Workspace ${name}` })
      await expect(seen).toContainText(`${colleague.name} (você)`)
      await expect(seen).toContainText(owner.email)
      await expect(colleaguePage.getByRole('form', { name: 'Criar workspace' })).toHaveCount(0)
      await expect(seen.getByRole('button')).toHaveCount(0)
      await expect(seen.getByRole('combobox')).toHaveCount(0)
    } finally {
      await context.close()
    }
  },
)

/** The owner (on `ownerApi`) invites `email` as a member, and the colleague (on `colleagueApi`) accepts. */
async function joinAs(
  colleagueApi: APIRequestContext,
  ownerApi: APIRequestContext,
  env: { apiUrl: string; webUrl: string },
  organizationId: string,
  email: string,
) {
  const headers = { origin: env.webUrl }
  const invited = await ownerApi.post(`${env.apiUrl}/api/auth/organization/invite-member`, {
    data: { email, role: member, organizationId },
    headers,
  })
  expect(invited.status(), await invited.text()).toBe(200)
  const invitationId = String(((await invited.json()) as { id: string | number }).id)
  const accepted = await colleagueApi.post(`${env.apiUrl}/api/auth/organization/accept-invitation`, {
    data: { invitationId },
    headers,
  })
  expect(accepted.status(), await accepted.text()).toBe(200)
}
