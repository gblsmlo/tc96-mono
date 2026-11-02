import { useQuery } from '@tanstack/react-query'
import { useId } from 'react'
import { SavedViewsPicker } from '../../saved-views'
import { tagsQueryOptions } from '../../tags'
import { agendaSavedView } from '../route/saved-view'
import type { AgendaSearch } from '../route/search'

const selectClass =
  'h-9 min-w-0 rounded-lg border border-input bg-background px-3 text-base text-foreground shadow-xs/5 outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/24 disabled:cursor-not-allowed disabled:opacity-64 sm:h-8 sm:text-sm dark:bg-input/32'

/**
 * The agenda's filter and the member's saved views of it. The tag is the URL's (REACT-PAT-10); choosing one keeps the
 * month on screen. The tag catalog is a plain query, so a slow or failed catalog never blocks the month.
 */
export function AgendaToolbar({
  search,
  onSearchChange,
}: {
  search: AgendaSearch
  onSearchChange: (search: AgendaSearch) => void
}) {
  const tagId = useId()
  const catalog = useQuery(tagsQueryOptions())

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col items-start gap-2">
        <label className="font-medium text-base/4.5 text-foreground sm:text-sm/4" htmlFor={tagId}>
          Filtrar por tag
        </label>
        <select
          className={selectClass}
          id={tagId}
          onChange={(event) => onSearchChange({ ...search, tag: Number.parseInt(event.target.value, 10) || undefined })}
          value={search.tag === undefined ? '' : String(search.tag)}
        >
          <option value="">Todas</option>
          {(catalog.data ?? []).map((tag) => (
            <option key={tag.id} value={String(tag.id)}>
              {tag.name}
            </option>
          ))}
        </select>
      </div>

      <SavedViewsPicker
        collection={agendaSavedView.collection}
        current={agendaSavedView.toConfiguration(search)}
        onApply={(configuration) =>
          onSearchChange(
            agendaSavedView.toSearch(
              configuration,
              search,
              catalog.data?.map((tag) => tag.id),
            ),
          )
        }
      />
    </div>
  )
}
