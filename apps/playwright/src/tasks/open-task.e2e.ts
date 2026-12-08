import { landedOn, reactHydrated } from '../fixtures'
import { expect, test } from './tasks-fixtures'

// TASKS-ADMIN-10: the preview and the route pages read the router and the cache the loader filled; only the browser
// runs them.
test.use({ storageState: { cookies: [], origins: [] } })

test(
  'a task opens in the preview, whose "Abrir a task" leads to its screen, titled with what the api stored',
  { tag: '@tasks' },
  async ({ page, env, createTask, taskTitle }) => {
    const task = await createTask(taskTitle)
    await page.goto(`${env.adminUrl}/tasks`)

    const row = page.getByRole('button', { name: `Abrir a task: ${taskTitle}` })
    await reactHydrated(row)
    await row.click()
    await page.getByRole('button', { name: 'Abrir a task', exact: true }).click()

    await landedOn(page).toBe(`${env.adminUrl}/tasks/${task.id}`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(taskTitle)
    await expect(page.getByTestId('task')).toContainText('Em aberto')
  },
)
