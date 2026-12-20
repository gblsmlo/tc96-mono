import { mutationOptions } from '@tanstack/react-query'
import {
  addWorkspaceMemberFn,
  createWorkspaceFn,
  deleteWorkspaceFn,
  removeWorkspaceMemberFn,
  renameWorkspaceFn,
} from '../functions/workspaces.functions'
import { workspacesQueries } from './workspaces-queries'
/** The workspace writes, one server function each. A success invalidates the workspaces read; a refusal nothing. */
export const workspacesMutations = {
  create: mutationOptions({
    mutationKey: ['workspaces', 'create'],
    mutationFn: (name: string) => createWorkspaceFn({ data: { name } }),
    onSuccess: (result, _input, _onMutateResult, { client }) =>
      result.ok ? client.invalidateQueries({ queryKey: workspacesQueries.all }) : undefined,
  }),
  rename: mutationOptions({
    mutationKey: ['workspaces', 'rename'],
    mutationFn: (input: { teamId: string; name: string }) => renameWorkspaceFn({ data: input }),
    onSuccess: (result, _input, _onMutateResult, { client }) =>
      result.ok ? client.invalidateQueries({ queryKey: workspacesQueries.all }) : undefined,
  }),
  delete: mutationOptions({
    mutationKey: ['workspaces', 'delete'],
    mutationFn: (teamId: string) => deleteWorkspaceFn({ data: { teamId } }),
    onSuccess: (result, _input, _onMutateResult, { client }) =>
      result.ok ? client.invalidateQueries({ queryKey: workspacesQueries.all }) : undefined,
  }),
  addMember: mutationOptions({
    mutationKey: ['workspaces', 'add-member'],
    mutationFn: (input: { teamId: string; userId: string }) => addWorkspaceMemberFn({ data: input }),
    onSuccess: (result, _input, _onMutateResult, { client }) =>
      result.ok ? client.invalidateQueries({ queryKey: workspacesQueries.all }) : undefined,
  }),
  removeMember: mutationOptions({
    mutationKey: ['workspaces', 'remove-member'],
    mutationFn: (input: { teamId: string; userId: string }) => removeWorkspaceMemberFn({ data: input }),
    onSuccess: (result, _input, _onMutateResult, { client }) =>
      result.ok ? client.invalidateQueries({ queryKey: workspacesQueries.all }) : undefined,
  }),
}
