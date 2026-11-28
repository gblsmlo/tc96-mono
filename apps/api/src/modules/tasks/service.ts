/**
 * The tasks service, in the role Elysia gives `service.ts`: the logic, apart from the controller. The logic already
 * exists in the tasks package as plain `(db, input)` functions that know no Elysia, so the service re-exports them
 * instead of wrapping them.
 */
export { createTask, listTasks, updateTask } from '@tc96/tasks'
