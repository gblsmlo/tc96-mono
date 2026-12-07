import { reactHydrated } from '../fixtures'
import { expect, test } from './tasks-fixtures'

// TASKS-ADMIN-07: the box's change is an event handler, so only the browser proves it.
test.use({ storageState: { cookies: [], origins: [] } })

test(
  'ticking the box completes the task, and the screen shows what the api stored',
  { tag: '@tasks' },
  async ({ page, env, createTask, taskTitle }) => {
    await createTask(taskTitle)
    await page.goto(`${env.adminUrl}/tasks`)

    const row = page.getByTestId('tasks').getByRole('listitem').filter({ hasText: taskTitle })
    const open = row.getByRole('checkbox', { name: 'Em aberto' })
    await expect(open).not.toBeChecked()
    await reactHydrated(open)
    await open.click()

    await expect(page.getByRole('status')).toContainText('Task concluída.')
    // The box is named by the task's state, so a box named "Concluída" and checked is the list read again after the
    // write invalidated it.
    await expect(row.getByRole('checkbox', { name: 'Concluída' })).toBeChecked()

    await page.reload()
    await expect(
      page.getByTestId('tasks').getByRole('listitem').filter({ hasText: taskTitle }).getByRole('checkbox'),
    ).toBeChecked()
  },
)
