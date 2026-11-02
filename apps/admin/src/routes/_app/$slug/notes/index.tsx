import { createFileRoute } from '@tanstack/react-router'
import { NOTES_PAGE_SIZE, NotesPage, notesListQueryOptions, notesSearch } from '../../../../features/notes'

// The route composes and loads (REACT-ARCH-09): the loader warms the cache with the same `queryOptions` the page
// reads, and returns nothing it fetched (ADR-0005 §2).
export const Route = createFileRoute('/_app/$slug/notes/')({
  validateSearch: notesSearch,
  loaderDeps: ({ search }) => ({ page: search.page }),
  loader: async ({ context, deps }) => {
    await context.queryClient.query({
      ...notesListQueryOptions({ limit: NOTES_PAGE_SIZE, offset: (deps.page - 1) * NOTES_PAGE_SIZE }),
      staleTime: 'static',
    })
  },
  component: Notes,
})

function Notes() {
  const { slug } = Route.useParams()
  const { page } = Route.useSearch()
  return <NotesPage page={page} slug={slug} />
}
