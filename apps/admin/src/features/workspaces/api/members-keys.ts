/**
 * The members' query keys, all rooted at `['members']` (ADR-0005 §3). The list takes no input (the session decides
 * the workspace), so no key carries a slug nor a workspace id. Only this file builds keys under the root.
 */
export const membersKeys = {
  all: ['members'] as const,
  lists: () => [...membersKeys.all, 'list'] as const,
  list: () => [...membersKeys.lists()] as const,
}
