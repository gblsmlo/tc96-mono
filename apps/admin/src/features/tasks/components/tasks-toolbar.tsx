import { useQuery } from '@tanstack/react-query'
import { SavedViewsPicker } from '../../saved-views'
import { tagsQueryOptions } from '../../tags'
import { LAYOUT_OPTIONS, SORT_OPTIONS, STATUS_OPTIONS } from '../config/vocabulary'
import { tasksSavedView } from '../route/saved-view'
import { type TasksSearch, taskLayouts } from '../route/search'
import { CheckboxRow, SelectRow } from './form-controls'

type TasksToolbarProps = {
  search: TasksSearch
  onSearchChange: (search: TasksSearch) => void
}

const optionOf = <T extends string>(options: readonly { value: T }[], raw: string): T | undefined =>
  options.find((option) => option.value === raw)?.value

/**
 * The filters of the task list, every one in the URL's search params (REACT-PAT-10): status, tag, sort, layout and the
 * archived toggle, and the member's saved views of the list. A filter change goes back to the first page. The tag
 * catalog is a plain query, so a slow or failed catalog leaves the other filters usable.
 */
export function TasksToolbar({ search, onSearchChange }: TasksToolbarProps) {
  const catalog = useQuery(tagsQueryOptions())
  const tagOptions = (catalog.data ?? []).map((tag) => ({ value: String(tag.id), label: tag.name }))
  const showArchived = search.archived === 'all'

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-4">
        <SelectRow
          label="Filtrar por status"
          onChange={(event) =>
            onSearchChange({ ...search, offset: 0, status: optionOf(STATUS_OPTIONS, event.target.value) })
          }
          options={STATUS_OPTIONS}
          placeholder="Todos"
          value={search.status ?? ''}
        />
        <SelectRow
          label="Filtrar por tag"
          onChange={(event) =>
            onSearchChange({ ...search, offset: 0, tag: Number.parseInt(event.target.value, 10) || undefined })
          }
          options={tagOptions}
          placeholder="Todas"
          value={search.tag === undefined ? '' : String(search.tag)}
        />
        <SelectRow
          label="Ordenar por"
          onChange={(event) =>
            onSearchChange({ ...search, offset: 0, sort: optionOf(SORT_OPTIONS, event.target.value) })
          }
          options={SORT_OPTIONS}
          placeholder="Padrão"
          value={search.sort ?? ''}
        />
        <SelectRow
          label="Exibir como"
          onChange={(event) =>
            onSearchChange({ ...search, layout: taskLayouts.find((layout) => layout === event.target.value) ?? 'list' })
          }
          options={LAYOUT_OPTIONS}
          value={search.layout}
        />
        <CheckboxRow
          checked={showArchived}
          label="Mostrar arquivadas"
          onChange={(event) =>
            onSearchChange({ ...search, offset: 0, archived: event.target.checked ? 'all' : 'exclude' })
          }
        />
      </div>

      <SavedViewsPicker
        collection={tasksSavedView.collection}
        current={tasksSavedView.toConfiguration(search)}
        onApply={(configuration) =>
          onSearchChange(
            tasksSavedView.toSearch(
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
