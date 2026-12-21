import type { Icon as PhosphorIcon } from '@phosphor-icons/react'
import { priorityAppearance, propertyIcons, statusAppearance, viewSettingsIcons } from '@tc96/ui/lib/vocabulary'
import { type PropertyMeta, PropertyMetaIcon } from '@tc96/ui/property-meta'
import type { ReactNode } from 'react'
import type {
  ViewSettingsAppearance,
  ViewSettingsIconName,
  ViewSettingsSchemaOption,
} from '../lib/view-settings-schema'

export type ViewSettingsIconMap = Readonly<Record<ViewSettingsIconName, PhosphorIcon>>

const vocabularyIcons: ViewSettingsIconMap = {
  ...propertyIcons,
  ...viewSettingsIcons,
}

export function resolveViewSettingsIcon(
  name: ViewSettingsIconName | undefined,
  icons: ViewSettingsIconMap | undefined,
): PhosphorIcon | undefined {
  if (name === undefined) return undefined
  return Object.hasOwn(icons ?? {}, name)
    ? icons?.[name]
    : Object.hasOwn(vocabularyIcons, name)
      ? vocabularyIcons[name]
      : undefined
}

function renderAppearance(appearance: ViewSettingsAppearance): ReactNode {
  const table: Readonly<Record<string, PropertyMeta>> =
    appearance.kind === 'status' ? statusAppearance : priorityAppearance
  const meta = Object.hasOwn(table, appearance.value) ? table[appearance.value] : undefined
  return meta ? <PropertyMetaIcon meta={meta} /> : null
}

export function renderViewSettingsOptionIcon(
  option: ViewSettingsSchemaOption,
  icons: ViewSettingsIconMap | undefined,
): ReactNode {
  if (option.appearance) return renderAppearance(option.appearance)
  const Icon = resolveViewSettingsIcon(option.icon, icons)
  return Icon ? <Icon aria-hidden="true" /> : null
}
