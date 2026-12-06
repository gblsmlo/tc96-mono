'use client'

import { ArrowsClockwiseIcon, CopyIcon, PencilSimpleIcon, TrashIcon } from '@phosphor-icons/react'
import { Button } from '@tc96/ui/button'
import { propertyIcons, viewSettingsIcons } from '@tc96/ui/lib/vocabulary'
import { MenuItem, MenuSeparator } from '@tc96/ui/menu'
import { PopoverClose } from '@tc96/ui/popover'
import { Separator } from '@tc96/ui/separator'
import { type ComponentType, Fragment, type ReactElement, type ReactNode, useState } from 'react'
import {
  type AnyViewSwitcherSchema,
  defaultViewSwitcherValue,
  type ResolvedViewSwitcherGroup,
  resolveViewSwitcherGroups,
  showsViewSwitcherSearch,
  type ViewIdOf,
  type ViewSwitcherIconName,
  type ViewSwitcherRuntimeLoading,
  type ViewSwitcherRuntimeViews,
  type ViewSwitcherSchemaView,
  type ViewSwitcherValue,
} from '../lib/view-switcher-schema'
import {
  ViewSwitcherCreate,
  ViewSwitcherItem,
  ViewSwitcherItems,
  ViewSwitcherMenu,
  type ViewSwitcherMenuVariant,
  ViewSwitcherSearch,
} from './view-switcher-menu'

export type ViewSwitcherIcon = ComponentType<{
  'aria-hidden'?: boolean | 'true' | 'false'
}>

export type ViewSwitcherIconMap = Readonly<Record<ViewSwitcherIconName, ViewSwitcherIcon>>

export interface ViewSwitcherChangeDetails {
  /** Id of the group the chosen view sits in. */
  group: string
  reason: 'select'
}

export interface ViewSwitcherActionDetails {
  /** Id of the group the view sits in. */
  group: string
}

type ViewHandler<S> = (view: ViewIdOf<S>, details: ViewSwitcherActionDetails) => void

export interface ViewSwitcherProps<S extends AnyViewSwitcherSchema> {
  className?: string
  /** By view id; `0` shows, a missing id shows nothing. */
  counts?: Readonly<Partial<Record<ViewIdOf<S>, number | string>>>
  /** Initial selection when the switcher keeps its own; defaults to `defaultViewSwitcherValue`. */
  defaultValue?: ViewSwitcherValue<S>
  /** Names a row that has a count; without it the row is named by its label alone. */
  formatCountLabel?: (label: string, count: number | string) => string
  /** Names the options button of a row. Defaults to `Opções de {label}`. */
  formatOptionsLabel?: (label: string) => string
  /** Writes the trigger text from the selected view label. Defaults to the label alone. */
  formatTriggerLabel?: (label: string, modified: boolean) => string
  /** Writes the update item from the selected view label. Defaults to `labels.update` of the schema. */
  formatUpdateLabel?: (label: string) => string
  /** Icons by the names the schema uses, taking precedence over the vocabulary. */
  icons?: ViewSwitcherIconMap
  /** By runtime group id: shows skeleton rows after the group's views. */
  loading?: ViewSwitcherRuntimeLoading<S>
  /** Locale of the search match. Defaults to `pt-BR`. */
  locale?: string
  /** The selected view differs from what is saved; the update item shows only then. */
  modified?: boolean
  /** The create item only shows with it, last in the popover. */
  onCreate?: () => void
  /** Shows Excluir in the options menu of the groups that list `delete`. */
  onDelete?: ViewHandler<S>
  /** Shows Duplicar in the options menu of the groups that list `duplicate`. */
  onDuplicate?: ViewHandler<S>
  /** Shows Renomear in the options menu of the groups that list `rename`. */
  onRename?: ViewHandler<S>
  /** Shows the update item for a modified selected view whose group lists `update`. */
  onUpdate?: ViewHandler<S>
  onValueChange?: (next: ViewIdOf<S>, details: ViewSwitcherChangeDetails) => void
  /** A change to the views is in flight: duplicate and update stay disabled. */
  pending?: boolean
  schema: S
  /** The selected view id, `null` for none; makes the switcher controlled. */
  value?: ViewSwitcherValue<S>
  variant?: ViewSwitcherMenuVariant
  /** By id of a group without views in the schema: the views that come from the server. */
  views?: ViewSwitcherRuntimeViews<S>
}

const vocabularyIcons: ViewSwitcherIconMap = {
  ...propertyIcons,
  ...viewSettingsIcons,
}

function resolveIcon(name: ViewSwitcherIconName | undefined, icons: ViewSwitcherIconMap | undefined): ReactNode {
  if (name === undefined) return null
  const Icon = Object.hasOwn(icons ?? {}, name)
    ? icons?.[name]
    : Object.hasOwn(vocabularyIcons, name)
      ? vocabularyIcons[name]
      : undefined
  return Icon ? <Icon aria-hidden="true" /> : null
}

/**
 * The whole view switcher from a static schema and the selected view id:
 * search, groups of views with their options menus, the empty text, the
 * update item and the create item. Each action shows only when its handler is
 * passed and the view's group lists it; the package filters the views by the
 * search, disables duplicate and update while `pending` and closes the popover
 * on every choice. Compose `ViewSwitcherMenu` by hand only for a switcher that
 * does not follow this shape.
 */
export function ViewSwitcher<S extends AnyViewSwitcherSchema>({
  className,
  counts,
  defaultValue,
  formatCountLabel,
  formatOptionsLabel,
  formatTriggerLabel,
  formatUpdateLabel,
  icons,
  loading,
  locale,
  modified = false,
  onCreate,
  onDelete,
  onDuplicate,
  onRename,
  onUpdate,
  onValueChange,
  pending = false,
  schema,
  value: controlledValue,
  variant,
  views,
}: Readonly<ViewSwitcherProps<S>>): ReactElement {
  const isControlled = controlledValue !== undefined
  const [uncontrolledValue, setUncontrolledValue] = useState<ViewSwitcherValue<S>>(() =>
    defaultValue === undefined ? defaultViewSwitcherValue(schema) : defaultValue,
  )
  const [query, setQuery] = useState('')
  const current = isControlled ? controlledValue : uncontrolledValue
  const labels = schema.labels

  const groups = resolveViewSwitcherGroups(schema, {
    loading,
    locale,
    query,
    views,
  })
  const selectedGroup =
    current === null
      ? undefined
      : resolveViewSwitcherGroups(schema, { views }).find((group) => group.views.some((view) => view.id === current))
  const selected = selectedGroup?.views.find((view) => view.id === current)
  const search = schema.search
  const countOf = counts as Readonly<Record<string, number | string | undefined>> | undefined

  const select = (view: ViewSwitcherSchemaView, group: string) => {
    const next = view.id as ViewIdOf<S>
    if (!isControlled) setUncontrolledValue(next)
    onValueChange?.(next, { group, reason: 'select' })
  }

  const renderActions = (group: ResolvedViewSwitcherGroup, view: ViewSwitcherSchemaView) => {
    const id = view.id as ViewIdOf<S>
    const details = { group: group.id }
    const rename = group.actions.includes('rename') ? onRename : undefined
    const duplicate = group.actions.includes('duplicate') ? onDuplicate : undefined
    const remove = group.actions.includes('delete') ? onDelete : undefined
    if (!rename && !duplicate && !remove) return undefined
    return (
      <>
        {rename ? (
          <MenuItem onClick={() => rename(id, details)}>
            <PencilSimpleIcon aria-hidden="true" />
            {labels?.rename ?? 'Renomear'}
          </MenuItem>
        ) : null}
        {duplicate ? (
          <MenuItem disabled={pending} onClick={() => duplicate(id, details)}>
            <CopyIcon aria-hidden="true" />
            {labels?.duplicate ?? 'Duplicar'}
          </MenuItem>
        ) : null}
        {remove ? (
          <>
            {rename || duplicate ? <MenuSeparator /> : null}
            <MenuItem onClick={() => remove(id, details)} variant="destructive">
              <TrashIcon aria-hidden="true" />
              {labels?.delete ?? 'Excluir'}
            </MenuItem>
          </>
        ) : null}
      </>
    )
  }

  const update = modified && selected && selectedGroup?.actions.includes('update') ? onUpdate : undefined

  const triggerLabel = selected
    ? (formatTriggerLabel?.(selected.label, modified) ?? selected.label)
    : (labels?.trigger ?? 'Selecionar view')

  return (
    <ViewSwitcherMenu
      className={className}
      icon={selected ? resolveIcon(selected.icon, icons) : undefined}
      label={triggerLabel}
      variant={variant}
    >
      {search && showsViewSwitcherSearch(schema, views) ? (
        <ViewSwitcherSearch
          label={search.label}
          onValueChange={setQuery}
          placeholder={search.placeholder}
          value={query}
        />
      ) : null}
      {groups.map((group, index) => (
        <Fragment key={group.id}>
          {index > 0 ? <Separator /> : null}
          <ViewSwitcherItems label={group.label} loading={group.loading}>
            {group.showLabel ? (
              <p
                aria-hidden="true"
                className="px-2 py-1 font-medium text-muted-foreground text-xs"
                data-slot="view-switcher-group-label"
              >
                {group.label}
              </p>
            ) : null}
            {group.views.map((view) => {
              const count = countOf?.[view.id]
              return (
                <ViewSwitcherItem
                  aria-label={
                    count === undefined || !formatCountLabel ? undefined : formatCountLabel(view.label, count)
                  }
                  count={count}
                  icon={resolveIcon(view.icon, icons)}
                  key={view.id}
                  label={view.label}
                  onSelect={() => select(view, group.id)}
                  options={renderActions(group, view)}
                  optionsLabel={formatOptionsLabel?.(view.label)}
                  selected={view.id === current}
                />
              )
            })}
          </ViewSwitcherItems>
        </Fragment>
      ))}
      {groups.length === 0 ? (
        <p className="px-2 py-1.5 text-muted-foreground text-sm" data-slot="view-switcher-empty">
          {labels?.empty ?? 'Nenhuma view encontrada'}
        </p>
      ) : null}
      {update || onCreate ? <Separator /> : null}
      {update && selected && selectedGroup ? (
        <PopoverClose
          data-slot="view-switcher-update"
          onClick={() => update(selected.id as ViewIdOf<S>, { group: selectedGroup.id })}
          render={
            <Button className="w-full justify-start" disabled={pending} size="sm" type="button" variant="ghost" />
          }
        >
          <ArrowsClockwiseIcon aria-hidden="true" />
          {formatUpdateLabel?.(selected.label) ?? labels?.update ?? 'Atualizar view'}
        </PopoverClose>
      ) : null}
      {onCreate ? <ViewSwitcherCreate label={labels?.create} onClick={onCreate} /> : null}
    </ViewSwitcherMenu>
  )
}
