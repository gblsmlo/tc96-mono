import type { CreateTaskBody, ListTasksQuery, Task } from './contract'

/** The active organization of the session, as a number. */
export type TaskScope = { organizationId: number }

/** What an update may change, named: a key the type does not allow never reaches the store. */
export type TaskChanges = { title?: string; completed?: boolean }

/**
 * What the tasks domain needs from storage, in its own words (ADR-0011). `@tc96/database/stores` implements it
 * (`createTaskStore`), and only the api's composition root hands a store to the use-cases.
 *
 * Every method takes the `organizationId` of the session and answers only about the tasks of that organization: a task
 * of another organization is `undefined`, as one that does not exist, so its existence never leaks. How the storage
 * isolates the tenants is the store's business, not the domain's.
 */
export interface TasksGateway {
  create(input: TaskScope & { task: CreateTaskBody }): Promise<Task>
  list(input: TaskScope & ListTasksQuery): Promise<{ items: Task[]; total: number }>
  find(input: TaskScope & { id: number }): Promise<Task | undefined>
  update(input: TaskScope & { id: number; changes: TaskChanges }): Promise<Task | undefined>
}
