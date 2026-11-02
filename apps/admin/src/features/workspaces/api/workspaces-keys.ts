/**
 * The workspace's query keys, all rooted at `['workspaces']` (ADR-0005 §3). The workspace is the session's, so the
 * one read takes no input and its key carries no slug nor workspace id. Only this file builds keys under the root;
 * another feature imports the factory through the barrel.
 */
export const workspacesKeys = {
  all: ['workspaces'] as const,
  current: () => [...workspacesKeys.all, 'current'] as const,
}
