import type {
  CollectionActionIds,
  CollectionActionInput,
  CollectionActionState,
  CollectionCatalogOption,
  CollectionCatalogsOf,
  CollectionDefinition,
  CollectionOptionsInput,
  CollectionRecordOf,
} from '../types/definition'
import type { CollectionState, CollectionStateOf } from '../types/state'
import { disabledFields } from './action-state'
import { isAllowedBy } from './is-allowed-by'
import { collectionOptionLabel } from './option-label'

export interface CollectionSelectionAction<D> {
  readonly id: CollectionActionIds<D>
  readonly label: string
  readonly icon: string | undefined
  readonly menu: 'more' | undefined
  readonly tone: 'destructive' | undefined
  readonly added: boolean
  readonly disabled: boolean
  readonly disabledReason?: string
  readonly ids: readonly string[]
  readonly choices: readonly { readonly id: string; readonly label: string }[] | null
}

type RecordFields = Readonly<Record<string, unknown>>

function offersSelection(action: CollectionActionInput): boolean {
  return typeof action.on === 'string' ? action.on === 'selection' : action.on.includes('selection')
}

export function choiceIdsOf(
  choices: CollectionOptionsInput,
  catalogs: Readonly<Record<string, readonly CollectionCatalogOption[] | undefined>> | undefined,
): readonly string[] {
  if (typeof choices === 'string') {
    return catalogs?.[choices]?.map((option) => option.id) ?? []
  }
  if ('by' in choices) return [...new Set(Object.values(choices.map).flat())]
  return choices
}

export function resolveCollectionSelectionActions<const D extends CollectionDefinition>(
  definition: D,
  state: CollectionStateOf<D>,
  records: readonly CollectionRecordOf<D>[],
  catalogs?: CollectionCatalogsOf<D>,
  stateOf?: (action: string, records: readonly RecordFields[]) => CollectionActionState | undefined,
): readonly CollectionSelectionAction<D>[] {
  const input: CollectionDefinition = definition
  const current = state as unknown as CollectionState
  const rows = records as unknown as readonly RecordFields[]
  const added = (input as { __added?: { actions?: readonly string[] } }).__added?.actions
  const catalogOptions = catalogs as
    Readonly<Record<string, readonly CollectionCatalogOption[] | undefined>> | undefined

  const recordsById = new Map<string, RecordFields>()
  for (const row of rows) recordsById.set(String(row[input.record.key]), row)

  const onScreen = current.selectedIds.filter((selectedId) => recordsById.has(selectedId))

  return Object.entries(input.actions ?? {})
    .filter(([, action]) => offersSelection(action))
    .map(([id, action]) => {
      const ids = onScreen.filter((selectedId) => {
        const row = recordsById.get(selectedId)
        return row !== undefined && isAllowedBy(action.when, row)
      })
      const overMax = action.max !== undefined && onScreen.length > action.max
      const blocked = stateOf?.(
        id,
        ids.map((selectedId) => recordsById.get(selectedId) as RecordFields),
      )
      return {
        id,
        label: input.labels.actions?.[id] ?? id,
        icon: action.icon,
        menu: action.menu,
        tone: action.tone,
        added: added?.includes(id) ?? false,
        ...disabledFields(blocked),
        disabled: overMax || ids.length === 0 || blocked !== undefined,
        ids,
        choices:
          action.choices === undefined
            ? null
            : choiceIdsOf(action.choices, catalogOptions).map((choiceId) => ({
                id: choiceId,
                label: collectionOptionLabel(definition, id, choiceId, catalogs, 'action'),
              })),
      }
    }) as unknown as readonly CollectionSelectionAction<D>[]
}
