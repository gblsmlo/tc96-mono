import {
  CalendarDotsIcon,
  DownloadSimpleIcon,
  FunnelSimpleIcon,
  GridFourIcon,
  KanbanIcon,
  RowsIcon,
  TableIcon,
} from '@phosphor-icons/react'
import { Button, type ButtonProps } from '@tc96/ui/button'
import { FilterRadioSubmenu } from '@tc96/ui/patterns/collection/shared/components/collection-filter-submenu'
import { CollectionToolbar } from '@tc96/ui/patterns/toolbar/components/collection-toolbar'
import {
  CollectionToolbarDescription,
  CollectionToolbarHeading,
  CollectionToolbarTitle,
} from '@tc96/ui/patterns/toolbar/components/collection-toolbar-heading'
import { ViewSettings, type ViewSettingsMode, ViewSettingsSection } from '@tc96/ui/patterns/view-settings/components'
import { ToolbarButton } from '@tc96/ui/toolbar'
import type { ReactNode } from 'react'
import type {
  DataCollectionMode,
  DataCollectionModeLabels,
  DataCollectionToolbarLabels,
  DataCollectionToolbarMode,
} from './types'

export const dataCollectionModeIcons = {
  calendar: CalendarDotsIcon,
  gallery: GridFourIcon,
  kanban: KanbanIcon,
  list: RowsIcon,
  table: TableIcon,
} as const satisfies Record<DataCollectionMode, ViewSettingsMode['icon']>

export interface DataCollectionToolbarButtonProps {
  /** Content rendered inside the element. */
  children: ReactNode
  /** Called when the user clicks. */
  onClick: () => void
  /** Which collection the block shows. */
  variant?: ButtonProps['variant']
}

/** Icon or text button of a data collection toolbar. Composes `ToolbarButton`. */
export function DataCollectionToolbarButton({
  children,
  onClick,
  variant = 'outline',
}: Readonly<DataCollectionToolbarButtonProps>) {
  return (
    <ToolbarButton onClick={onClick} render={<Button type="button" variant={variant} />}>
      {children}
    </ToolbarButton>
  )
}

export interface DataCollectionToolbarProps<TMode extends DataCollectionToolbarMode, TStatus extends string> {
  /** Secondary text under the title. */
  description?: string
  /** Texts the component shows; any key left out keeps its pt-BR default. */
  labels: DataCollectionToolbarLabels
  /** Content of the left toolbar slot. */
  left?: ReactNode
  /** Shows the loading state. */
  loading: boolean
  /** The active layout. The block keeps it locally when absent. */
  mode: TMode
  /** Texts of the layout switch. */
  modeLabels: DataCollectionModeLabels
  /** Layouts the block offers. */
  modes: readonly TMode[]
  /** Called when the user clicks the primary create action; the action shows only when set. */
  onCreate?: () => void
  /** Called when the user exports; the action shows only when set. */
  onExport?: () => void
  /** Called with the new layout when the user changes it. */
  onModeChange: (mode: TMode) => void
  /** Called with the new status filter when the user changes it. */
  onStatusFilterChange: (status: TStatus | null) => void
  /** The active status filter. */
  statusFilter: TStatus | null
  /** Label of each status. */
  statusLabels: Record<TStatus, string>
  /** Statuses the filter offers. */
  statuses: readonly TStatus[]
}

/** Toolbar of a data collection: the heading on the left, the search and settings on the right. Composes the collection toolbar pattern. */
export function DataCollectionToolbar<TMode extends DataCollectionToolbarMode, TStatus extends string>({
  description,
  labels,
  left,
  loading,
  mode,
  modeLabels,
  modes,
  onCreate,
  onExport,
  onModeChange,
  onStatusFilterChange,
  statusFilter,
  statusLabels,
  statuses,
}: Readonly<DataCollectionToolbarProps<TMode, TStatus>>) {
  const viewModes = modes.map((value): ViewSettingsMode<TMode> => ({
    icon: dataCollectionModeIcons[value],
    label: modeLabels[value],
    value,
  }))

  return (
    <CollectionToolbar
      aria-label={labels.toolbar}
      className="min-h-14 flex-wrap gap-y-3"
      left={
        left ?? (
          <CollectionToolbarHeading>
            <CollectionToolbarTitle>{labels.title}</CollectionToolbarTitle>
            <CollectionToolbarDescription>{loading ? undefined : description}</CollectionToolbarDescription>
          </CollectionToolbarHeading>
        )
      }
      right={
        loading ? undefined : (
          <>
            <ViewSettings
              activeFilterCount={statusFilter ? 1 : 0}
              clearLabel={labels.clearFilters}
              formatTriggerLabel={labels.filterCount}
              label={labels.display}
              mode={mode}
              modes={viewModes}
              onClearFilters={() => onStatusFilterChange(null)}
              onModeChange={onModeChange}
            >
              <ViewSettingsSection label={labels.filters}>
                <FilterRadioSubmenu
                  clearLabel={labels.allStatuses}
                  icon={FunnelSimpleIcon}
                  label={labels.status}
                  onValueChange={(value) => onStatusFilterChange(statuses.find((status) => status === value) ?? null)}
                  options={statuses.map((status) => [status, statusLabels[status]] as const)}
                  value={statusFilter ?? ''}
                />
              </ViewSettingsSection>
            </ViewSettings>
            {onExport ? (
              <DataCollectionToolbarButton onClick={onExport} variant="ghost">
                <DownloadSimpleIcon aria-hidden="true" />
                {labels.export}
              </DataCollectionToolbarButton>
            ) : null}
            {onCreate ? (
              <DataCollectionToolbarButton onClick={onCreate} variant="default">
                {labels.create}
              </DataCollectionToolbarButton>
            ) : null}
          </>
        )
      }
    />
  )
}
