'use client'

import { DotsThreeIcon, ListPlusIcon } from '@phosphor-icons/react'
import { type ReactNode, useMemo } from 'react'
import { ActionBar, type ActionBarItem } from '../../action-bar/components/action-bar'
import { formatCollectionText, pluralCollectionText } from '../lib/resolve-collection-texts'
import { type CollectionSelectionAction, resolveCollectionSelectionActions } from '../lib/selection-actions'
import type {
  CollectionActionStateOf,
  CollectionDefinition,
  CollectionRecordOf,
  CollectionTexts,
  CollectionTextsOf,
} from '../types/definition'
import type { CollectionCatalogsOf, CollectionIcon, CollectionRun } from '../types/parts'
import type { CollectionAction, CollectionChangeOf, CollectionStateOf } from '../types/state'

export interface CollectionSelectionBarProps<D extends CollectionDefinition> {
  definition: D
  actionState?: CollectionActionStateOf<D> | undefined
  state: CollectionStateOf<D>
  records: readonly CollectionRecordOf<D>[]
  catalogs: CollectionCatalogsOf<D>
  texts: CollectionTextsOf<D>
  icons: Readonly<Record<string, CollectionIcon | undefined>>
  locale: string
  selectedRows: readonly CollectionRecordOf<D>[]
  handlers: Readonly<Record<string, ((run: CollectionRun) => void) | undefined>> | undefined
  onClearSelection: () => void
  onCreateSubRecord?: ((record: CollectionRecordOf<D>) => void) | undefined
  onChange: (change: CollectionChangeOf<D>) => void
  onAction: (action: CollectionAction<D>) => void
  reloading?: boolean
}

export function CollectionSelectionBar<D extends CollectionDefinition>({
  actionState,
  catalogs,
  definition,
  handlers,
  icons,
  locale,
  onAction,
  onChange,
  onClearSelection,
  onCreateSubRecord,
  records,
  reloading = false,
  selectedRows,
  state,
  texts,
}: Readonly<CollectionSelectionBarProps<D>>): ReactNode {
  const resolved: CollectionTexts = texts
  const offered = useMemo(
    () =>
      resolveCollectionSelectionActions(
        definition,
        state,
        records,
        catalogs,
        actionState === undefined
          ? undefined
          : (action, rows) =>
              actionState({
                action: action as never,
                records: rows as unknown as readonly CollectionRecordOf<D>[],
                scope: 'selection',
              }),
      ),
    [actionState, catalogs, definition, records, state],
  )

  const run = (action: CollectionSelectionAction<D>, choice?: string) => {
    onChange({ cause: 'action', selectedIds: [], type: 'select' })
    const payload: CollectionRun = choice === undefined ? { ids: action.ids } : { choice, ids: action.ids }
    if (action.added) {
      handlers?.[String(action.id)]?.(payload)
      return
    }
    onAction({
      ...payload,
      action: action.id,
      type: 'run',
    } as unknown as CollectionAction<D>)
  }

  const iconOf = (name: string | undefined): ReactNode => {
    const Icon = name === undefined ? undefined : icons[name]
    return Icon === undefined ? undefined : <Icon />
  }

  type Item = ActionBarItem<CollectionRecordOf<D>>
  const itemOf = (action: CollectionSelectionAction<D>): Item => ({
    disabled: reloading || action.disabled,
    disabledReason: action.disabledReason,
    icon: iconOf(action.icon),
    id: String(action.id),
    label: action.label,
    onSelect: action.choices === null ? () => run(action) : undefined,
    variant: action.tone,
    submenu:
      action.choices === null
        ? undefined
        : [
            {
              items: action.choices.map((choice) => ({
                id: choice.id,
                label: choice.label,
                onSelect: () => run(action, choice.id),
              })),
            },
          ],
  })

  const grouped = offered.filter((action) => action.menu === 'more')
  const items: Item[] = []
  for (const action of offered) {
    if (action.menu !== 'more') items.push(itemOf(action))
    else if (action === grouped[0])
      items.push({
        disabled: grouped.every((one) => reloading || one.disabled),
        icon: <DotsThreeIcon />,
        id: 'more',
        label: resolved.moreActions,
        submenu: [{ items: grouped.map(itemOf) }],
      })
  }

  const isSafe = (item: Item) => item.variant !== 'destructive'

  const [onlyRow] = selectedRows
  if (onCreateSubRecord !== undefined) {
    const at = items.findIndex((item) => item.id === 'more' || item.variant === 'destructive')
    items.splice(at === -1 ? items.length : at, 0, {
      disabled: reloading || selectedRows.length !== 1,
      disabledReason: resolved.createSubRecordOne,
      icon: <ListPlusIcon />,
      id: 'createSubRecord',
      label: resolved.createSubRecord,
      onSelect: () => {
        if (onlyRow !== undefined) onCreateSubRecord(onlyRow)
      },
    })
  }

  return (
    <ActionBar
      actions={[
        { id: 'actions', items: items.filter(isSafe) },
        { id: 'destructive', items: items.filter((item) => !isSafe(item)) },
      ].filter((group) => group.items.length > 0)}
      clearSelectionLabel={resolved.clearSelection}
      formatSelection={(count) =>
        formatCollectionText(pluralCollectionText(resolved.selectedCount, count, locale), { count })
      }
      label={resolved.selectionActions}
      onClearSelection={onClearSelection}
      selectedCount={selectedRows.length}
      selectedRows={selectedRows}
    />
  )
}
