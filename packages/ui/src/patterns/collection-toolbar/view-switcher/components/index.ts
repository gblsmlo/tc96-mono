'use client'

export type { ViewSwitcherState } from '../hooks/use-view-switcher-state'
export { useViewSwitcherState } from '../hooks/use-view-switcher-state'
export type {
  AnyViewSwitcherSchema,
  GroupIdOf,
  ResolvedViewSwitcherGroup,
  ResolveViewSwitcherOptions,
  RuntimeGroupIdOf,
  ViewIdOf,
  ViewSwitcherActionName,
  ViewSwitcherDefinition,
  ViewSwitcherGroup,
  ViewSwitcherIconName,
  ViewSwitcherLabels,
  ViewSwitcherRuntimeLoading,
  ViewSwitcherRuntimeViews,
  ViewSwitcherSchema,
  ViewSwitcherSchemaView,
  ViewSwitcherSearchDefinition,
  ViewSwitcherValue,
} from '../lib/view-switcher-schema'
export {
  defaultViewSwitcherValue,
  defineViewSwitcher,
  listViewSwitcherViews,
  resolveViewSwitcherGroups,
  restoreViewSwitcherValue,
  showsViewSwitcherSearch,
  viewSwitcherActionNames,
} from '../lib/view-switcher-schema'
export type {
  ViewSwitcherActionDetails,
  ViewSwitcherChangeDetails,
  ViewSwitcherIcon,
  ViewSwitcherIconMap,
  ViewSwitcherProps,
} from './view-switcher'
export { ViewSwitcher } from './view-switcher'
export type {
  ViewSwitcherCreateProps,
  ViewSwitcherItemProps,
  ViewSwitcherItemsProps,
  ViewSwitcherMenuProps,
  ViewSwitcherMenuVariant,
  ViewSwitcherSearchProps,
} from './view-switcher-menu'
export {
  ViewSwitcherCreate,
  ViewSwitcherItem,
  ViewSwitcherItems,
  ViewSwitcherMenu,
  ViewSwitcherSearch,
} from './view-switcher-menu'
