import { ArrowsDownUpIcon, FileTextIcon, ListBulletsIcon } from '@phosphor-icons/react'
import { CollectionToolbar } from '@tc96/ui/patterns/toolbar/components/collection-toolbar'
import {
  ViewSettingsMenu,
  type ViewSettingsSchemaOption,
  type ViewSettingsValue,
} from '@tc96/ui/patterns/view-settings/components'
import { type ReactNode, useMemo } from 'react'
import { dataCollectionModeIcons } from '../shared/collection/data-collection-toolbar'
import { DocumentsCreateMenu, type DocumentsCreateMenuProps, hasDocumentsCreate } from './documents-create-menu'
import { documentsGroupings, documentsSorts, documentsTypes } from './documents-options'
import { createDocumentsViewSettings, type DocumentsViewSettingsSchema } from './documents-schema-ui'
import type {
  DocumentsGroupBy,
  DocumentsLabels,
  DocumentsMode,
  DocumentsPerson,
  DocumentsSort,
  DocumentsType,
} from './types'

export interface DocumentsToolbarProps extends Omit<DocumentsCreateMenuProps, 'labels'> {
  /** Id of the person the records are filtered by in Criado por; `null` means everyone. */
  creatorFilter: string | null
  /** The grouping of the records; `null` means no grouping. The block keeps it locally when absent. */
  groupBy: DocumentsGroupBy | null
  /** Texts the component shows; any key left out keeps its pt-BR default. */
  labels: DocumentsLabels
  /** Content of the left toolbar slot. */
  left: ReactNode
  /** Shows the loading state. */
  loading: boolean
  /** The active layout. The block keeps it locally when absent. */
  mode: DocumentsMode
  /** Called with the new creator id, or `null`, when the user changes the Criado por filter; the filter shows only when set. */
  onCreatorFilterChange?: (creatorId: string | null) => void
  /** Called with the new grouping when the user changes it. */
  onGroupByChange?: (groupBy: DocumentsGroupBy | null) => void
  /** Called with the new layout when the user changes it. */
  onModeChange: (mode: DocumentsMode) => void
  /** Called with the current settings when the user saves the preference; the action shows only when set. */
  onSavePreference?: () => void
  /** Called with the new sort when the user changes it. */
  onSortChange?: (sort: DocumentsSort | null) => void
  /** Called with the new type filter when the user changes it. */
  onTypeFilterChange?: (types: DocumentsType[]) => void
  /** People offered in the Criado por filter. */
  people: readonly DocumentsPerson[]
  /** The active sort; `null` means the default order. The block keeps it locally when absent. */
  sort: DocumentsSort | null
  /** The active type filter. */
  typeFilter: readonly DocumentsType[]
  /** The Exibição menu as data; built from `labels` when absent. */
  viewSettingsSchema?: DocumentsViewSettingsSchema
}

const icons = {
  ...dataCollectionModeIcons,
  group: ListBulletsIcon,
  sort: ArrowsDownUpIcon,
  type: FileTextIcon,
}

const choose = <TValue extends string>(values: readonly TValue[], value: string | null): TValue | null =>
  value === null ? null : (values.find((item) => item === value) ?? null)

const sameIds = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((id) => b.includes(id))

const valueOptions = <TValue extends string>(
  values: readonly TValue[],
  labelOf: Readonly<Record<TValue, string>>,
): ViewSettingsSchemaOption[] => values.map((value) => ({ label: labelOf[value], value }))

/** Toolbar of `Documents`: composes the collection toolbar, the view settings menu and the primary action. Reports every change through its callbacks; it never filters or fetches. */
export function DocumentsToolbar({
  accept,
  creatorFilter,
  groupBy,
  labels,
  left,
  loading,
  mode,
  onCreateLink,
  onCreateNote,
  onCreatePage,
  onCreatorFilterChange,
  onGroupByChange,
  onModeChange,
  onSavePreference,
  onSortChange,
  onTypeFilterChange,
  onUpload,
  people,
  sort,
  typeFilter,
  viewSettingsSchema,
}: Readonly<DocumentsToolbarProps>) {
  const create = { onCreateLink, onCreateNote, onCreatePage, onUpload }
  const schema = useMemo(() => viewSettingsSchema ?? createDocumentsViewSettings(labels), [labels, viewSettingsSchema])
  const layoutValue = {
    creator: onCreatorFilterChange ? creatorFilter : null,
    groupBy: onGroupByChange ? groupBy : null,
    sort: onSortChange ? sort : null,
    type: onTypeFilterChange ? typeFilter : [],
  }
  const value: ViewSettingsValue<typeof schema> = {
    layouts: {
      gallery: layoutValue,
      list: layoutValue,
      table: layoutValue,
    },
    mode,
  }

  return (
    <CollectionToolbar
      aria-label={labels.toolbar}
      className="min-h-14 flex-wrap gap-y-3"
      left={left}
      right={
        <>
          <ViewSettingsMenu
            formatTriggerLabel={labels.filterCount}
            icons={icons}
            onSavePreference={onSavePreference ? () => onSavePreference() : undefined}
            onValueChange={(next, details) => {
              if (details.reason === 'mode') {
                onModeChange(next.mode)
                return
              }
              const after = next.layouts[next.mode]
              if (after.sort !== layoutValue.sort) {
                onSortChange?.(choose(documentsSorts, after.sort))
              }
              if (after.groupBy !== layoutValue.groupBy) {
                onGroupByChange?.(choose(documentsGroupings, after.groupBy))
              }
              if (!sameIds(after.type, layoutValue.type)) {
                onTypeFilterChange?.(documentsTypes.filter((type) => after.type.includes(type)))
              }
              if (after.creator !== layoutValue.creator) {
                onCreatorFilterChange?.(after.creator)
              }
            }}
            options={{
              creator: onCreatorFilterChange
                ? people.map((person): ViewSettingsSchemaOption => ({
                    label: person.label,
                    value: person.id,
                  }))
                : undefined,
              groupBy: onGroupByChange ? valueOptions(documentsGroupings, labels.groupings) : undefined,
              sort: onSortChange ? valueOptions(documentsSorts, labels.sorts) : undefined,
              type: onTypeFilterChange ? valueOptions(documentsTypes, labels.types) : undefined,
            }}
            schema={schema}
            value={value}
          />
          {loading || !hasDocumentsCreate(create) ? null : (
            <DocumentsCreateMenu accept={accept} labels={labels} {...create} />
          )}
        </>
      }
    />
  )
}
