import { reactHydrated } from '../fixtures'
import { expect, test } from './tasks-fixtures'

// TASKS-ADMIN-06: the form's submit is an event handler, so only the browser proves it.
test.use({ storageState: { cookies: [], origins: [] } })

test(
  'submitting the form creates the task, which the list shows from the api',
  { tag: '@tasks' },
  async ({ page, env, owner: _owner, taskTitle }) => {
    await page.goto(`${env.adminUrl}/tasks`)
    await expect(page.getByTestId('tasks-empty')).toBeVisible()

    const submit = page.getByRole('button', { name: 'Criar task' })
    await reactHydrated(submit)
    const title = page.getByLabel('Nova task')
    await title.fill(taskTitle)
    await submit.click()

    // The empty page gives way to the list, and the notice survives the swap (both share one workspace store).
    await expect(page.getByRole('status')).toContainText('Task criada.')
    const list = page.getByTestId('tasks')
    await expect(list.getByRole('link', { name: taskTitle })).toBeVisible()
    await expect(page.getByTestId('tasks-total')).toHaveText('1 task')
    await expect(page.getByLabel('Nova task')).toHaveValue('')

    // A new document reads the api again: the task was stored, not only drawn.
    await page.reload()
    await expect(page.getByTestId('tasks').getByRole('link', { name: taskTitle })).toBeVisible()
  },
)
