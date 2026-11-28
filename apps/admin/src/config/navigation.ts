import { FIRST_PAGE } from './constants'
import { vocabulary } from './vocabulary'

/** The sections of the signed-in admin, in the order the shell shows them, each opening on its first page. */
export const NAVIGATION = [
  { to: '/users', label: vocabulary.navigation.users, search: FIRST_PAGE },
  { to: '/tasks', label: vocabulary.navigation.tasks, search: FIRST_PAGE },
] as const
