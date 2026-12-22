'use client'

import { RowsIcon } from '@phosphor-icons/react'
import { MenuCheckboxItem, MenuSeparator } from '@tc96/ui/menu'
import { Fragment, type ReactElement, useRef, useState } from 'react'
import {
  type AnyViewSettingsSchema,
  clearViewSettingsFilters,
  countActiveFilters,
  defaultViewSettingsValue,
  fromValueRecord,
  isViewSettingsModified,
  type JsonValue,
  type ModeValueOf,
  type RuntimeItemIdOf,
  resetViewSettings,
  resolveViewSettingsLayout,
  snapshotViewSettings,
  toValueRecord,
  type ViewSettingsItem,
  type ViewSettingsSchemaOption,
  type ViewSettingsSnapshot,
  type ViewSettingsValue,
} from '../lib/view-settings-schema'
import { ViewSettings, ViewSettingsSection } from './view-settings'
import { ViewSettingsFieldSection } from './view-settings-field-section'
import { renderViewSettingsOptionIcon, resolveViewSettingsIcon, type ViewSettingsIconMap } from './view-settings-icons'
import { ViewSettingsMultiSubmenu } from './view-settings-multi-submenu'
import { ViewSettingsShowAllFields } from './view-settings-show-all-fields'
import { ViewSettingsSubmenu } from './view-settings-submenu'

export type ViewSettingsChangeReason = 'clear' | 'item' | 'mode' | 'reset' | 'showAll'

export interface ViewSettingsChangeDetails {
  /** Item id for `item`, `mode` for `mode`, the fields group id for `showAll` and field toggles; absent for `clear` and `reset`. */
  id?: string
  /** What the user did. */
  reason: ViewSettingsChangeReason
}

export interface ViewSettingsMenuProps<S extends AnyViewSettingsSchema> {
  /** Extra classes for the trigger. */
  className?: string
  /** Initial value when the menu keeps its own; defaults to the schema defaults. */
  defaultValue?: ViewSettingsValue<S>
  /** Writes the trigger label from the label and the active filter count. */
  formatTriggerLabel?: (label: string, activeFilterCount: number) => string
  /** Phosphor icons by the names the schema uses, taking precedence over the vocabulary. */
  icons?: ViewSettingsIconMap
  /** Items whose options are still loading, by item id. Only items without options in the schema. */
  loading?: { readonly [Id in RuntimeItemIdOf<S>]?: boolean }
  /** A setting the consumer keeps outside the menu differs from its default: "Redefinir" and "Salvar preferência" enable as for a change in the menu. */
  modifiedOutside?: boolean
  /** Called with the whole next value and what changed it. */
  onValueChange?: (next: ViewSettingsValue<S>, details: ViewSettingsChangeDetails) => void
  /** Called with the value ready to store; the save item only shows with it. */
  onSavePreference?: (snapshot: ViewSettingsSnapshot) => void
  /** Options of the items that have none in the schema, by item id. */
  options?: {
    readonly [Id in RuntimeItemIdOf<S>]?: readonly ViewSettingsSchemaOption[]
  }
  /** The menu as data: modes, sections, fields and labels. */
  schema: S
  /** The whole value; makes the menu controlled. */
  value?: ViewSettingsValue<S>
}

type LayoutValues = Readonly<Record<string, JsonValue>>

type ValueRecord = Readonly<Record<string, unknown>>

function layoutOf(
  schema: AnyViewSettingsSchema,
  value: ValueRecord,
): { mode: string | undefined; values: LayoutValues } {
  if (!schema.modes) return { mode: undefined, values: value as LayoutValues }
  const mode = String(value.mode)
  const layouts = value.layouts as Readonly<Record<string, LayoutValues>>
  return { mode, values: layouts[mode] ?? {} }
}

function withLayout(
  schema: AnyViewSettingsSchema,
  value: ValueRecord,
  mode: string | undefined,
  values: LayoutValues,
): ValueRecord {
  if (!schema.modes || mode === undefined) return values
  const layouts = value.layouts as Readonly<Record<string, LayoutValues>>
  return { ...value, layouts: { ...layouts, [mode]: values } }
}

function insertInOrder(ids: readonly string[], id: string, order: readonly string[]): readonly string[] {
  const position = order.indexOf(id)
  const before = ids.findIndex((entry) => order.indexOf(entry) > position)
  return before === -1 ? [...ids, id] : [...ids.slice(0, before), id, ...ids.slice(before)]
}

/**
 * The whole display menu from a schema and one value: layout tabs, sections of
 * submenus and switches, the fields group and the footer. The package counts
 * the active filters and decides what "Limpar filtros", "Redefinir" and
 * "Salvar preferência" do; the consumer stores the value and handles
 * `onValueChange`. Compose `ViewSettings` by hand only for a menu that does
 * not follow this shape.
 */
export function ViewSettingsMenu<S extends AnyViewSettingsSchema>({
  className,
  defaultValue,
  formatTriggerLabel,
  icons,
  loading,
  modifiedOutside = false,
  onSavePreference,
  onValueChange,
  options,
  schema,
  value: controlledValue,
}: Readonly<ViewSettingsMenuProps<S>>): ReactElement {
  const isControlled = controlledValue !== undefined
  const [uncontrolledValue, setUncontrolledValue] = useState<ViewSettingsValue<S>>(
    () => defaultValue ?? defaultViewSettingsValue(schema),
  )
  const current = isControlled ? controlledValue : uncontrolledValue
  const latest = useRef(current)
  latest.current = current

  const emit = (next: ValueRecord, details: ViewSettingsChangeDetails) => {
    const nextValue = fromValueRecord(schema, next)
    latest.current = nextValue
    if (!isControlled) setUncontrolledValue(nextValue)
    onValueChange?.(nextValue, details)
  }

  const record = toValueRecord(current)
  const { mode, values } = layoutOf(schema, record)
  const resolved = resolveViewSettingsLayout(schema, mode as ModeValueOf<S>)
  const activeFilterCount = countActiveFilters(schema, current)
  const modified = modifiedOutside || isViewSettingsModified(schema, current)
  const hasFilterItems = schema.sections.some((section) => section.items.some((item) => item.countsAsFilter))
  const runtimeOptions = options as
    Readonly<Record<string, readonly ViewSettingsSchemaOption[] | undefined>> | undefined
  const runtimeLoading = loading as Readonly<Record<string, boolean | undefined>> | undefined

  const latestRecord = () => toValueRecord(latest.current)
  const setItem = (id: string, next: JsonValue) => {
    const { mode: latestMode, values: latestValues } = layoutOf(schema, latestRecord())
    emit(
      withLayout(schema, latestRecord(), latestMode, {
        ...latestValues,
        [id]: next,
      }),
      { id, reason: 'item' },
    )
  }

  const renderItem = (item: ViewSettingsItem): ReactElement | null => {
    const icon = resolveViewSettingsIcon(item.icon, icons)
    if (item.kind === 'toggle') {
      const Icon = icon
      return (
        <MenuCheckboxItem
          checked={values[item.id] === true}
          closeOnClick={false}
          key={item.id}
          onCheckedChange={(checked) => setItem(item.id, checked)}
          variant="switch"
        >
          {Icon ? <Icon aria-hidden="true" /> : null}
          <span className="truncate">{item.label}</span>
        </MenuCheckboxItem>
      )
    }
    const itemOptions = item.options ?? runtimeOptions?.[item.id]
    const isLoading = runtimeLoading?.[item.id] === true
    if (!itemOptions && !isLoading) return null
    const choices = (itemOptions ?? []).map((option) => ({
      icon: renderViewSettingsOptionIcon(option, icons),
      label: option.label,
      value: option.value,
    }))
    if (item.kind === 'multi') {
      const selected = values[item.id]
      return (
        <ViewSettingsMultiSubmenu
          allLabel={item.allLabel}
          icon={icon}
          key={item.id}
          label={item.label}
          loading={isLoading}
          onSelectedChange={(next) => setItem(item.id, [...next])}
          options={choices}
          selected={Array.isArray(selected) ? (selected as string[]) : []}
        />
      )
    }
    const selected = values[item.id]
    return (
      <ViewSettingsSubmenu
        all={
          item.allLabel
            ? {
                label: item.allLabel,
                onSelect: () => setItem(item.id, null),
              }
            : undefined
        }
        icon={icon}
        key={item.id}
        label={item.label}
        loading={isLoading}
        onValueChange={(next) => setItem(item.id, next)}
        options={choices}
        value={typeof selected === 'string' ? selected : undefined}
      />
    )
  }

  const renderedSections = resolved.sections
    .map((section) => ({
      id: section.id,
      items: section.items.map(renderItem).filter((node): node is ReactElement => node !== null),
      label: section.label,
    }))
    .filter((section) => section.items.length > 0)

  const fieldsDefinition = resolved.fields
  const fieldOrder = fieldsDefinition?.fields.map((field) => field.id) ?? []
  const savedFieldIds = fieldsDefinition ? values[fieldsDefinition.id] : []
  const visibleFieldIds = Array.isArray(savedFieldIds) ? (savedFieldIds as string[]) : []
  const fields =
    fieldsDefinition?.fields.map((field) => ({
      icon: resolveViewSettingsIcon(field.icon, icons),
      id: field.id,
      label: field.label,
      typeLabel: field.typeLabel,
      visible: visibleFieldIds.includes(field.id),
    })) ?? []
  const hiddenFieldIds = fieldOrder.filter((id) => !visibleFieldIds.includes(id))

  const setVisibleFields = (next: readonly string[], details: ViewSettingsChangeDetails) => {
    if (!fieldsDefinition) return
    const { mode: latestMode, values: latestValues } = layoutOf(schema, latestRecord())
    emit(
      withLayout(schema, latestRecord(), latestMode, {
        ...latestValues,
        [fieldsDefinition.id]: [...next],
      }),
      details,
    )
  }

  const modes = (schema.modes ?? []).map((option) => ({
    icon: resolveViewSettingsIcon(option.icon, icons) ?? RowsIcon,
    label: option.label,
    value: option.value,
  }))

  return (
    <ViewSettings
      activeFilterCount={activeFilterCount}
      className={className}
      clearLabel={schema.labels?.clearFilters}
      formatTriggerLabel={formatTriggerLabel}
      label={schema.labels?.trigger}
      mode={mode}
      modes={modes}
      onClearFilters={
        hasFilterItems
          ? () => emit(toValueRecord(clearViewSettingsFilters(schema, latest.current)), { reason: 'clear' })
          : undefined
      }
      onModeChange={(next) => emit({ ...latestRecord(), mode: next }, { id: 'mode', reason: 'mode' })}
      onReset={() =>
        emit(toValueRecord(resetViewSettings(schema, latest.current)), {
          reason: 'reset',
        })
      }
      onSavePreference={
        onSavePreference ? () => onSavePreference(snapshotViewSettings(schema, latest.current)) : undefined
      }
      resetDisabled={!modified}
      resetLabel={schema.labels?.reset}
      savePreferenceDisabled={!modified}
      savePreferenceLabel={schema.labels?.savePreference}
    >
      {renderedSections.map((section, index) => (
        <Fragment key={section.id}>
          {index > 0 ? <MenuSeparator /> : null}
          <ViewSettingsSection label={section.label}>{section.items}</ViewSettingsSection>
        </Fragment>
      ))}
      {fieldsDefinition && fields.length > 0 ? (
        <>
          {renderedSections.length > 0 ? <MenuSeparator /> : null}
          <ViewSettingsFieldSection
            fields={fields}
            label={fieldsDefinition.label}
            onVisibleChange={(id, visible) =>
              setVisibleFields(
                visible
                  ? insertInOrder(visibleFieldIds, id, fieldOrder)
                  : visibleFieldIds.filter((entry) => entry !== id),
                { id: fieldsDefinition.id, reason: 'item' },
              )
            }
          />
          <ViewSettingsShowAllFields
            hiddenCount={hiddenFieldIds.length}
            label={fieldsDefinition.showAllLabel}
            onShowAll={() =>
              setVisibleFields([...visibleFieldIds, ...hiddenFieldIds], {
                id: fieldsDefinition.id,
                reason: 'showAll',
              })
            }
          />
        </>
      ) : null}
    </ViewSettings>
  )
}
