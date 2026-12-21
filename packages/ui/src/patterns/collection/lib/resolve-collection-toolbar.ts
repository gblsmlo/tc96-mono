import {
  defineViewSwitcher,
  type ViewSwitcherDefinition,
  type ViewSwitcherGroup,
  viewSwitcherActionNames,
} from '../../collection-toolbar/view-switcher/lib/view-switcher-schema'
import type { CollectionDefinition, CollectionTexts, CollectionTextsOf } from '../types/definition'
import { collectionSwitcherIds } from './view-switcher-bridge'

export interface CollectionHeaderToolbarCreate {
  readonly label: string
  readonly options: readonly { readonly id: string; readonly label: string }[]
}

export interface CollectionHeaderToolbarDescription {
  readonly title: string
  readonly switcher: ViewSwitcherDefinition | null
  readonly savePreference: boolean
  readonly create: CollectionHeaderToolbarCreate | null
}

type Views = NonNullable<CollectionDefinition['views']>

function switcherOf(definition: CollectionDefinition, views: Views, texts: CollectionTexts): ViewSwitcherDefinition {
  const ids = collectionSwitcherIds
  const viewLabels = definition.labels.views
  const items = views.items ?? []
  const fixedIds = views.all ? [ids.all, ...items] : items
  const fixed: ViewSwitcherGroup = {
    id: ids.fixedGroup,
    label: texts.viewList,
    searchable: false,
    views: fixedIds.map((id) => ({
      id,
      label: viewLabels?.[id] ?? id,
      icon: id,
    })),
  }
  const saved: ViewSwitcherGroup = {
    id: ids.savedGroup,
    label: texts.savedViews.savedViews,
    separated: false,
    actions: viewSwitcherActionNames,
  }
  const labels = {
    create: texts.savedViews.create,
    delete: texts.savedViews.delete,
    duplicate: texts.savedViews.duplicate,
    empty: texts.savedViews.empty,
    modified: texts.savedViews.modified,
    options: texts.savedViews.options,
    rename: texts.savedViews.rename,
    trigger: texts.viewList,
    update: texts.savedViews.update,
  }
  const schema: ViewSwitcherDefinition = views.saved
    ? {
        groups: [fixed, saved],
        labels,
        search: {
          label: texts.savedViews.search,
          minViews: 6,
          placeholder: texts.savedViews.searchPlaceholder,
        },
      }
    : { groups: [fixed], labels }
  return defineViewSwitcher(schema)
}

export function resolveCollectionToolbar<const D extends CollectionDefinition>(
  definition: D,
  texts: CollectionTextsOf<D>,
): CollectionHeaderToolbarDescription {
  const input: CollectionDefinition = definition
  const resolved: CollectionTexts = texts
  return {
    title: resolved.title ?? '',
    switcher: input.views === undefined ? null : switcherOf(input, input.views, resolved),
    savePreference: input.savePreference === true,
    create:
      input.create === undefined
        ? null
        : {
            label: resolved.create,
            options: (input.create.options ?? []).map((id) => ({
              id,
              label: input.labels.create?.[id] ?? id,
            })),
          },
  }
}
