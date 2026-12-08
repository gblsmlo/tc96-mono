import { reactHydrated } from '../fixtures'
import { expect, test } from './tasks-fixtures'

// TASKS-ADMIN-06: the dialog's submit is an event handler, so only the browser proves it.
test.use({ storageState: { cookies: [], origins: [] } })

test(
  'the Nova task dialog creates the task, which the list shows from the api',
  { tag: '@tasks' },
  async ({ page, env, orgOwner: _orgOwner, taskTitle }) => {
    await page.goto(`${env.adminUrl}/tasks`)
    await expect(page.getByText('Nenhuma task ainda.')).toBeVisible()

    const newTask = page.getByRole('button', { name: 'Nova task' })
    await reactHydrated(newTask)
    await newTask.click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Título').fill(taskTitle)
    await dialog.getByRole('button', { name: 'Criar task' }).click()

    await expect(page.getByRole('status').filter({ hasText: 'Task criada.' })).toBeVisible()
    await expect(dialog).toBeHidden()
    await expect(page.getByRole('button', { name: `Abrir a task: ${taskTitle}` })).toBeVisible()

    // A new document reads the api again: the task was stored, not only drawn.
    await page.reload()
    await expect(page.getByRole('button', { name: `Abrir a task: ${taskTitle}` })).toBeVisible()
  },
)
