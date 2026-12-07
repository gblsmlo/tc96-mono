import { landedOn, reactHydrated } from '../fixtures'
import { expect, test } from './tasks-fixtures'

// TASKS-ADMIN-10: the route pages read the router and the cache the loader filled; only the browser runs them.
test.use({ storageState: { cookies: [], origins: [] } })

test(
  "a task's link opens its screen, titled with what the api stored",
  { tag: '@tasks' },
  async ({ page, env, createTask, taskTitle }) => {
    const task = await createTask(taskTitle)
    await page.goto(`${env.adminUrl}/tasks`)

    const link = page.getByTestId('tasks').getByRole('link', { name: taskTitle })
    await reactHydrated(link)
    await link.click()

    await landedOn(page).toBe(`${env.adminUrl}/tasks/${task.id}`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(taskTitle)
    await expect(page.getByTestId('task')).toContainText('Em aberto')
  },
)
