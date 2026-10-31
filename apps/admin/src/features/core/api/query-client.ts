import { QueryClient } from '@tanstack/react-query'
import { shouldRetry } from './retry'

/** Query data counts as fresh for 30 seconds: above zero, so data hydrated from the server is not refetched on mount (TSQ-SSR-05). */
export const DEFAULT_STALE_TIME = 30_000

/** One per `getRouter()`: the server gets one per request and the browser one per session, never a module-level one (TSQ-SSR-04). */
export const createQueryClient = () =>
  new QueryClient({ defaultOptions: { queries: { staleTime: DEFAULT_STALE_TIME, retry: shouldRetry } } })
