import { ViewSwitcher, type ViewSwitcherIcon } from '@tc96/ui/patterns/view-switcher/components'
import { type ReactNode, useMemo } from 'react'
import {
  createDataCollectionViewSwitcher,
  dataCollectionSavedViewIconName,
  dataCollectionSavedViewPrefix,
  dataCollectionViewIconName,
} from './data-collection-view-switcher-schema-ui'
import { defaultDataCollectionLocale, defaultDataCollectionSavedViewLabels } from './labels'
import type { DataCollectionSavedView, DataCollectionSavedViewLabels } from './types'

export interface DataCollectionViewSwitcherProps<TView extends string> {
  /** Record count of each view, shown next to the view name. */
  counts?: Partial<Record<TView, number>>
  /** Icon of each view by id. */
  icons?: Partial<Record<TView, ReactNode>>
  /** Accessible name of the element. */
  label: string
  /** BCP 47 locale used to format dates and numbers. */
  locale?: string
  /** Marks the selected view as modified from its saved state. */
  modified?: boolean
  /** Called when the user chooses to create a saved view; the action shows only when set. */
  onSavedViewCreate?: () => void
  /** Called when the user chooses to delete a saved view; the action shows only when set. */
  onSavedViewDelete?: (savedViewId: string) => void
  /** Called when the user chooses to duplicate a saved view; the action shows only when set. */
  onSavedViewDuplicate?: (savedViewId: string) => void
  /** Called when the user chooses to rename a saved view; the action shows only when set. */
  onSavedViewRename?: (savedViewId: string) => void
  /** Called when the user chooses to select a saved view; the action shows only when set. */
  onSavedViewSelect?: (savedViewId: string) => void
  /** Called when the user chooses to update a saved view; the action shows only when set. */
  onSavedViewUpdate?: () => void
  /** Called with the new view when the user changes it. */
  onViewChange: (view: TView) => void
  /** Called with the view id when the user duplicates a view. */
  onViewDuplicate?: (view: TView) => void
  /** Id of the selected saved view; `null` means a base view. */
  savedViewId?: string | null
  /** Texts of the saved view menu. */
  savedViewLabels?: Partial<DataCollectionSavedViewLabels>
  /** Saved views listed after the base views. */
  savedViews?: readonly DataCollectionSavedView[]
  /** Shows skeleton rows in the saved view list while it loads. */
  savedViewsLoading?: boolean
  /** A saved view change is in flight; its actions show a pending state. */
  savedViewsPending?: boolean
  /** The selected view. The block keeps it locally when absent. */
  view: TView
  /** Names the counted item, such as `contatos`, in the view counts. */
  viewCountName?: (label: string, count: number) => string
  /** Label of each view by id. */
  viewLabels: Record<TView, string>
  /** Views the view switcher offers. */
  views: readonly TView[]
}

/** View switcher of a data collection: the base views with their counts, then the saved views with create, update, rename, duplicate and delete. A `ViewSwitcher` on the static schema of `data-collection-view-switcher-schema-ui.ts`; it never applies a saved view. */
export function DataCollectionViewSwitcher<TView extends string>({
  counts,
  icons,
  label,
  locale = defaultDataCollectionLocale,
  modified = false,
  onSavedViewCreate,
  onSavedViewDelete,
  onSavedViewDuplicate,
  onSavedViewRename,
  onSavedViewSelect,
  onSavedViewUpdate,
  onViewChange,
  onViewDuplicate,
  savedViewId,
  savedViewLabels,
  savedViews,
  savedViewsLoading = false,
  savedViewsPending = false,
  view,
  viewCountName,
  viewLabels,
  views,
}: Readonly<DataCollectionViewSwitcherProps<TView>>) {
  const labels = useMemo(() => ({ ...defaultDataCollectionSavedViewLabels, ...savedViewLabels }), [savedViewLabels])
  const schema = useMemo(() => createDataCollectionViewSwitcher(label, labels), [label, labels])
  const activeSavedView = savedViews?.find((item) => item.id === savedViewId)

  const iconMap = useMemo(() => {
    const map: Record<string, ViewSwitcherIcon> = {}
    for (const item of views) {
      const node = icons?.[item]
      if (node != null) map[dataCollectionViewIconName(item)] = () => node
    }
    for (const item of savedViews ?? []) {
      const node = item.icon
      if (node != null) {
        map[dataCollectionSavedViewIconName(item.id)] = () => node
      }
    }
    return map
  }, [icons, savedViews, views])

  const toSavedViewId = (id: string) => id.slice(dataCollectionSavedViewPrefix.length)
  const savedViewHandler =
    (handler: ((savedViewId: string) => void) | undefined) => (id: string, details: { group: string }) => {
      if (details.group === 'saved') handler?.(toSavedViewId(id))
    }

  return (
    <ViewSwitcher
      counts={counts}
      formatCountLabel={viewCountName ? (itemLabel, count) => viewCountName(itemLabel, Number(count)) : undefined}
      formatOptionsLabel={labels.options}
      formatTriggerLabel={(itemLabel, isModified) => (isModified ? labels.modified(itemLabel) : itemLabel)}
      formatUpdateLabel={labels.update}
      icons={iconMap}
      loading={{ saved: savedViewsLoading }}
      locale={locale}
      modified={modified}
      onCreate={onSavedViewCreate}
      onDelete={onSavedViewDelete ? savedViewHandler(onSavedViewDelete) : undefined}
      onDuplicate={
        onSavedViewDuplicate || onViewDuplicate
          ? (id, details) => {
              if (details.group === 'saved') {
                onSavedViewDuplicate?.(toSavedViewId(id))
              } else {
                onViewDuplicate?.(id as TView)
              }
            }
          : undefined
      }
      onRename={onSavedViewRename ? savedViewHandler(onSavedViewRename) : undefined}
      onUpdate={onSavedViewUpdate ? () => onSavedViewUpdate() : undefined}
      onValueChange={(next, { group }) => {
        if (group === 'saved') onSavedViewSelect?.(toSavedViewId(next))
        else onViewChange(next as TView)
      }}
      pending={savedViewsPending}
      schema={schema}
      value={activeSavedView ? `${dataCollectionSavedViewPrefix}${activeSavedView.id}` : view}
      views={{
        saved: savedViews?.map((item) => ({
          icon: item.icon == null ? undefined : dataCollectionSavedViewIconName(item.id),
          id: `${dataCollectionSavedViewPrefix}${item.id}`,
          label: item.label,
        })),
        views: views.map((item) => ({
          icon: icons?.[item] == null ? undefined : dataCollectionViewIconName(item),
          id: item,
          label: viewLabels[item],
        })),
      }}
    />
  )
}
