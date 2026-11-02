import { useMutation, useQueryClient } from '@tanstack/react-query'
import type {
  ChecklistItemInput,
  ChecklistItemPatchInput,
  CreateTaskInput,
  UpdateTaskInput,
} from '@tc96/tasks/contract/query'
import { activityKeys } from '../../activity'
import { taskKeys } from './task-queries'
import { useTasksApi } from './tasks-api'

// Every write returns the invalidation's Promise, so the mutation stays pending until the screen shows what the api now
// holds (TSQ-MUT-02). Each one invalidates the narrowest prefix that covers its effect (TSQ-MUT-07): a change to a task
// refreshes that task and the lists that show it; a checklist edit refreshes only that task's checklist.

/** Creates a task; the lists change, and no detail exists yet. */
export function useCreateTask() {
  const api = useTasksApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateTaskInput) => api.create(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: taskKeys.lists() }),
  })
}

/** Changes fields of one task. */
export function useUpdateTask(id: number) {
  const api = useTasksApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (changes: UpdateTaskInput) => api.update(id, changes),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: taskKeys.detail(id) }),
        queryClient.invalidateQueries({ queryKey: taskKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: activityKeys.record({ type: 'task', id }) }),
      ]),
  })
}

/** Archives or brings back one task (the creator's alone). */
export function useSetTaskArchived(id: number) {
  const api = useTasksApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (archive: boolean) => api.setArchived(id, archive),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: taskKeys.detail(id) }),
        queryClient.invalidateQueries({ queryKey: taskKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: activityKeys.record({ type: 'task', id }) }),
      ]),
  })
}

/** The three writes of a task's checklist. They touch the checklist and nothing else a screen shows. */
export function useChecklistMutations(taskId: number) {
  const api = useTasksApi()
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: taskKeys.checklist(taskId) })
  return {
    add: useMutation({
      mutationFn: (item: ChecklistItemInput) => api.addItem(taskId, item),
      onSettled: refresh,
    }),
    patch: useMutation({
      mutationFn: ({ itemId, changes }: { itemId: number; changes: ChecklistItemPatchInput }) =>
        api.patchItem(taskId, itemId, changes),
      onSettled: refresh,
    }),
    remove: useMutation({
      mutationFn: (itemId: number) => api.removeItem(taskId, itemId),
      onSettled: refresh,
    }),
  }
}
