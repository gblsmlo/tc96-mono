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
import { disabledFields } from './action-state'
import { isAllowedBy } from './is-allowed-by'
import { collectionOptionLabel } from './option-label'
import { choiceIdsOf } from './selection-actions'

export interface CollectionRowAction<D> {
  readonly id: CollectionActionIds<D>
  readonly label: string
  readonly icon: string | undefined
  readonly tone: 'destructive' | undefined
  readonly added: boolean
  readonly disabled?: true
  readonly disabledReason?: string
  readonly choices: readonly { readonly id: string; readonly label: string }[] | null
}

type CatalogOptions = Readonly<Record<string, readonly CollectionCatalogOption[] | undefined>> | undefined

function rowChoiceIdsOf(
  choices: CollectionOptionsInput,
  record: Readonly<Record<string, unknown>>,
  catalogs: CatalogOptions,
): readonly string[] {
  if (typeof choices !== 'string' && 'by' in choices) {
    return choices.map[String(record[choices.by])] ?? []
  }
  return choiceIdsOf(choices, catalogs)
}

function drawnOnRow(action: CollectionActionInput): boolean {
  const onRow = typeof action.on === 'string' ? action.on === 'row' : action.on.includes('row')
  return onRow
}

export function collectionHasRowActions(definition: CollectionDefinition): boolean {
  return Object.values(definition.actions ?? {}).some(drawnOnRow)
}

export function resolveCollectionRowActions<const D extends CollectionDefinition>(
  definition: D,
  record: CollectionRecordOf<D>,
  catalogs?: CollectionCatalogsOf<D>,
  stateOf?: (action: string) => CollectionActionState | undefined,
): readonly CollectionRowAction<D>[] {
  const input: CollectionDefinition = definition
  const added = (input as { __added?: { actions?: readonly string[] } }).__added?.actions
  return Object.entries(input.actions ?? {})
    .filter(([, action]) => drawnOnRow(action) && isAllowedBy(action.when, record as object))
    .map(([id, action]) => ({
      id,
      label: input.labels.actions?.[id] ?? id,
      icon: action.icon,
      tone: action.tone,
      added: added?.includes(id) ?? false,
      ...disabledFields(stateOf?.(id)),
      choices:
        action.choices === undefined
          ? null
          : rowChoiceIdsOf(action.choices, record as Readonly<Record<string, unknown>>, catalogs as CatalogOptions).map(
              (choiceId) => ({
                id: choiceId,
                label: collectionOptionLabel(definition, id, choiceId, catalogs, 'action'),
              }),
            ),
    })) as unknown as readonly CollectionRowAction<D>[]
}
