import type { ViewSwitcherActionName } from '../../collection-toolbar/view-switcher/lib/view-switcher-schema'
import type { CollectionDefinition } from '../types/definition'
import type { CollectionAction, CollectionChange, CollectionChangeOf, CollectionState } from '../types/state'

export const collectionSwitcherIds = {
  all: 'all',
  fixedGroup: 'views',
  savedGroup: 'saved',
  savedPrefix: 'saved:',
} as const

function savedViewIdOf(viewId: string): string {
  const { savedPrefix } = collectionSwitcherIds
  return viewId.startsWith(savedPrefix) ? viewId.slice(savedPrefix.length) : viewId
}

export function collectionSwitcherValue(state: CollectionState): string | null {
  if (state.savedViewId !== null) {
    return `${collectionSwitcherIds.savedPrefix}${state.savedViewId}`
  }
  return state.view ?? collectionSwitcherIds.all
}

export function changeFromViewSwitcher<const D extends CollectionDefinition>(
  definition: D,
  viewId: string,
  group: string,
): CollectionChangeOf<D> {
  const input: CollectionDefinition = definition
  const ids = collectionSwitcherIds
  let change: CollectionChange
  if (group === ids.savedGroup) {
    change = { type: 'savedView', savedViewId: savedViewIdOf(viewId) }
  } else if (viewId === ids.all && input.views?.all) {
    change = { type: 'view', view: null }
  } else {
    change = { type: 'view', view: viewId }
  }
  return change as unknown as CollectionChangeOf<D>
}

export function actionFromViewSwitcher<const D extends CollectionDefinition>(
  viewId: string | null,
  action: ViewSwitcherActionName | 'create',
): Extract<CollectionAction<D>, { type: 'savedView' }> {
  const result = {
    type: 'savedView',
    operation: action,
    savedViewId: action === 'create' || viewId === null ? null : savedViewIdOf(viewId),
  }
  return result as unknown as Extract<CollectionAction<D>, { type: 'savedView' }>
}
