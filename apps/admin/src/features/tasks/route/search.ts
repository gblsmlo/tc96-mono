import { listTasksQuery } from '@tc96/tasks/contract'
import type { z } from 'zod'

// Not `.strip()`: the contract's `.strict()` keeps an unknown parameter an error of the route, and its defaults
// already fill what the URL leaves out.
export const tasksSearch = listTasksQuery
export type TasksSearch = z.infer<typeof tasksSearch>
