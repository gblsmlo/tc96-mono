/** How many tasks a page of the list shows: the `limit` the web asks the api for. */
export const TASKS_PAGE_SIZE = 20

/**
 * The paths of the web's pages. The site is static (no server to resolve `/tasks/:id`), so the single task page reads
 * its id from the query string.
 */
export const ROUTES = {
  signIn: '/sign-in',
  tasks: '/tasks',
  task: (id: number) => `/tasks/detail?id=${id}`,
} as const
