import { useMutation, useQueryClient } from '@tanstack/react-query'
import { logoutFn } from './logout'

type UseLogoutOptions = {
  /** Replaceable in a test; the default is the server function. */
  logout?: () => Promise<{ redirectTo: string }>
  /** Leaves the admin. A full document load, so no route state survives. */
  navigate?: (url: string) => void
}

/**
 * Logging out. The keys carry neither the user nor the workspace, so the browser's `QueryClient` is cleared once
 * the session ends: the next account signed in on this tab must not read the previous one's cache (ADR-0005 §3).
 * The cache work lives in the mutation, the navigation in the `mutate` call (TSQ-MUT-03).
 */
export function useLogout({
  logout = logoutFn,
  navigate = (url) => window.location.assign(url),
}: UseLogoutOptions = {}) {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: logout,
    onSuccess: () => queryClient.clear(),
  })
  return {
    ...mutation,
    logout: () => mutation.mutate(undefined, { onSuccess: ({ redirectTo }) => navigate(redirectTo) }),
  }
}
