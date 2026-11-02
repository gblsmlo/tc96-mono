import { createFileRoute } from '@tanstack/react-router'
import { AgendaPage, agendaListQueryOptions, agendaSearch, agendaWindow } from '../../../../features/agenda'

// The route composes and loads (REACT-ARCH-09): the loader warms the cache with the same `queryOptions` the page
// reads, through a cache-respecting read, and returns nothing it fetched (ADR-0005 §2).
export const Route = createFileRoute('/_app/$slug/agenda/')({
  validateSearch: agendaSearch,
  loaderDeps: ({ search }) => ({ month: search.month, tag: search.tag }),
  loader: async ({ context, deps }) => {
    await context.queryClient.query({
      ...agendaListQueryOptions(agendaWindow(deps.month, new Date()), deps.tag),
      staleTime: 'static',
    })
  },
  component: Agenda,
})

function Agenda() {
  const { slug } = Route.useParams()
  const { month, tag } = Route.useSearch()
  const navigate = Route.useNavigate()
  return <AgendaPage month={month} onSearchChange={(next) => navigate({ search: next })} slug={slug} tag={tag} />
}
