import { reactHydrated } from '../fixtures'
import { expect, test } from './tasks-fixtures'

// TASKS-ADMIN-07: the status menu's change is an event handler, so only the browser proves it.
test.use({ storageState: { cookies: [], origins: [] } })

test(
  "setting a task's status to Concluído completes it, and the screen shows what the api stored",
  { tag: '@tasks' },
  async ({ page, env, createTask, taskTitle }) => {
    await createTask(taskTitle)
    await page.goto(`${env.adminUrl}/tasks`)

    const open = page.getByRole('combobox', { name: 'Status: A fazer' })
    await reactHydrated(open)
    await open.click()
    await page.getByRole('option', { name: 'Concluído' }).click()

    await expect(page.getByRole('status').filter({ hasText: 'Task concluída.' })).toBeVisible()
    // The select is named by the task's status, so "Concluído" is the list read again after the write invalidated it.
    await expect(page.getByRole('combobox', { name: 'Status: Concluído' })).toBeVisible()

    await page.reload()
    await expect(page.getByRole('combobox', { name: 'Status: Concluído' })).toBeVisible()
  },
)
