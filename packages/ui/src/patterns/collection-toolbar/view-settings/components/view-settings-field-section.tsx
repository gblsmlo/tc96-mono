'use client'

import type { Icon as PhosphorIcon } from '@phosphor-icons/react'
import { MenuCheckboxItem } from '@tc96/ui/menu'
import type { ReactElement, ReactNode } from 'react'
import { ViewSettingsSection } from './view-settings'

export interface ViewSettingsField {
  /** Icon of the field. */
  icon?: PhosphorIcon
  /** Identifier reported when visibility changes. */
  id: string
  /** Name of the field. */
  label: string
  /** Type of the field, shown beside its name. */
  typeLabel?: string
  /** Whether the field is shown in the collection. */
  visible: boolean
}

export interface ViewSettingsFieldSectionProps {
  /** Fields listed with a visibility switch each. */
  fields: readonly ViewSettingsField[]
  /** Title of the section. */
  label: ReactNode
  /** Called with the field id and its next visibility. */
  onVisibleChange: (id: string, visible: boolean) => void
}

/** Section that lists the fields of a collection with a switch to show or hide each. Renders nothing without fields. */
export function ViewSettingsFieldSection({
  fields,
  label,
  onVisibleChange,
}: Readonly<ViewSettingsFieldSectionProps>): ReactElement | null {
  if (fields.length === 0) return null

  return (
    <ViewSettingsSection
      label={
        <span className="flex justify-between gap-2">
          {label}{' '}
          <span className="-me-0.5" data-slot="view-settings-field-count">
            {fields.length}
          </span>
        </span>
      }
    >
      {fields.map(({ icon: Icon, id, label: fieldLabel, typeLabel, visible }) => (
        <MenuCheckboxItem
          checked={visible}
          closeOnClick={false}
          data-field={id}
          key={id}
          onCheckedChange={(checked) => onVisibleChange(id, checked)}
          variant="switch"
        >
          {Icon ? <Icon aria-hidden="true" /> : null}
          <span className="truncate">{fieldLabel}</span>
          {typeLabel ? <span className="ms-auto shrink-0 text-muted-foreground text-xs">{typeLabel}</span> : null}
        </MenuCheckboxItem>
      ))}
    </ViewSettingsSection>
  )
}
