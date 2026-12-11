'use client'

import {
  ArrowCounterClockwiseIcon,
  ArrowsCounterClockwiseIcon,
  FloppyDiskIcon,
  type Icon as PhosphorIcon,
  SlidersHorizontalIcon,
} from '@phosphor-icons/react'
import {
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuPopup,
  MenuPrimitive,
  MenuRadioGroup,
  Menu as MenuRoot,
  MenuSeparator,
} from '@tc96/ui/menu'
import { cn } from '@tc96/ui/lib/cn'
import type { ReactElement, ReactNode } from 'react'
import { CollectionToolbarMenuTrigger } from '../../toolbar/components/collection-toolbar-menu-trigger'

export interface ViewSettingsMode<TMode extends string = string> {
  /** Icon of the layout tab. */
  icon: PhosphorIcon
  /** Label of the layout tab. */
  label: string
  /** Value reported when the tab is chosen. */
  value: TMode
}

/** `inline` puts the icon beside the label (up to three modes); `stacked` puts it above (four or more). */
export type ViewSettingsModeLayout = 'inline' | 'stacked'

export interface ViewSettingsProps<TMode extends string = string> {
  /** Some no rótulo do gatilho quando zero, na mesma gramática do `FilterMenu`. */
  activeFilterCount?: number
  /** The sections of the menu. */
  children: ReactNode
  /** Extra classes for the trigger. */
  className?: string
  /** Text of the item that clears the filters. */
  clearLabel?: string
  /** Writes the trigger label from the label and the active filter count. */
  formatTriggerLabel?: (label: string, activeFilterCount: number) => string
  /** Text of the trigger. */
  label?: string
  /** Active layout, matched against the `value` of `modes`. */
  mode?: TMode
  /** Arrangement of the layout tabs. Defaults to `inline` under four modes and `stacked` from four. */
  modeLayout?: ViewSettingsModeLayout
  /** Na ordem da coleção; com menos de dois modos, as tabs não aparecem. */
  modes?: readonly ViewSettingsMode<TMode>[]
  /** Called by the clear item, which only shows with a handler and is disabled without active filters. */
  onClearFilters?: () => void
  /** Called with the layout chosen in the tabs. */
  onModeChange?: (mode: TMode) => void
  /** Called by the reset item, which only shows with a handler. */
  onReset?: () => void
  /** Sem handler o rodapé não compõe o item: guardar preferência é opcional. */
  onSavePreference?: () => void
  /** Disables the reset item. */
  resetDisabled?: boolean
  /** Text of the reset item. */
  resetLabel?: string
  /** Disables the save item. */
  savePreferenceDisabled?: boolean
  /** Text of the save item. */
  savePreferenceLabel?: string
}

export interface ViewSettingsSectionProps {
  /** Rows of the section. */
  children: ReactNode
  /** Title of the section. */
  label: ReactNode
}

const defaultTriggerLabel = (label: string, count: number) => `${label} (${count})`

const popupWidth = (modeCount: number) => {
  if (modeCount < 4) return 'w-80'
  return 'w-96'
}

/**
 * Superfície única de ajustes da view: filtro avançado e configuração deixam de
 * ser dois gatilhos vizinhos e passam a ser seções de um só menu.
 *
 * O pacote não decide quais modos ou seções existem — só a moldura, as tabs de
 * modo, a contagem no rótulo e o rodapé. A coleção fornece as opções.
 */
export function ViewSettings<TMode extends string = string>({
  activeFilterCount = 0,
  children,
  className,
  clearLabel = 'Limpar filtros',
  formatTriggerLabel = defaultTriggerLabel,
  label = 'Exibição',
  mode,
  modeLayout,
  modes = [],
  onClearFilters,
  onModeChange,
  onReset,
  onSavePreference,
  resetDisabled = false,
  resetLabel = 'Redefinir',
  savePreferenceDisabled = false,
  savePreferenceLabel = 'Salvar preferência',
}: Readonly<ViewSettingsProps<TMode>>): ReactElement {
  const normalizedActiveCount = Math.max(0, activeFilterCount)
  const triggerLabel = normalizedActiveCount ? formatTriggerLabel(label, normalizedActiveCount) : label
  const hasModeTabs = modes.length > 1

  return (
    <MenuRoot>
      <CollectionToolbarMenuTrigger className={className}>
        <SlidersHorizontalIcon aria-hidden="true" />
        {triggerLabel}
      </CollectionToolbarMenuTrigger>
      <MenuPopup align="end" className={popupWidth(modes.length)}>
        {hasModeTabs ? (
          <ViewSettingsModeTabs
            layout={modeLayout ?? (modes.length < 4 ? 'inline' : 'stacked')}
            modes={modes}
            onModeChange={onModeChange}
            value={mode}
          />
        ) : null}
        {children}
        <MenuSeparator />
        {/* Limpar antes de guardar: descartar volta ao ponto de partida, guardar
            avança a partir dele — a ordem é a mesma sequência de decisão. */}
        {onClearFilters ? (
          <MenuItem closeOnClick={false} disabled={!normalizedActiveCount} onClick={onClearFilters}>
            <ArrowCounterClockwiseIcon aria-hidden="true" />
            {clearLabel}
          </MenuItem>
        ) : null}
        {onReset ? (
          <MenuItem closeOnClick={false} disabled={resetDisabled} onClick={onReset}>
            <ArrowsCounterClockwiseIcon aria-hidden="true" />
            {resetLabel}
          </MenuItem>
        ) : null}
        {onSavePreference ? (
          <MenuItem disabled={savePreferenceDisabled} onClick={onSavePreference}>
            <FloppyDiskIcon aria-hidden="true" />
            {savePreferenceLabel}
          </MenuItem>
        ) : null}
      </MenuPopup>
    </MenuRoot>
  )
}

function ViewSettingsModeTabs<TMode extends string>({
  layout,
  modes,
  onModeChange,
  value,
}: Readonly<{
  layout: ViewSettingsModeLayout
  modes: readonly ViewSettingsMode<TMode>[]
  onModeChange?: (mode: TMode) => void
  value?: TMode
}>): ReactElement {
  return (
    <MenuRadioGroup
      className={cn('mb-1.5 flex rounded-lg', layout === 'stacked' ? 'gap-1 p-1' : 'gap-0.5 p-0.5')}
      onValueChange={(next: TMode) => onModeChange?.(next)}
      value={value}
    >
      {modes.map(({ icon: Icon, label, value: modeValue }) => (
        <MenuPrimitive.RadioItem
          className={cn(
            'flex min-w-0 flex-auto cursor-default select-none items-center justify-center rounded-md text-muted-foreground outline-none data-checked:bg-background not-data-checked:data-highlighted:bg-accent data-highlighted:text-foreground data-checked:text-foreground data-checked:shadow-(shadow:--input-shadow) dark:data-checked:bg-input [&_svg:not([class*=size-])]:size-4 [&_svg]:pointer-events-none [&_svg]:shrink-0',
            layout === 'stacked'
              ? 'flex-col gap-1.5 px-2 py-2 text-xs'
              : 'min-h-8 gap-1.5 px-1.5 text-sm pointer-coarse:min-h-11 sm:min-h-7',
          )}
          closeOnClick
          data-layout={layout}
          data-slot="view-settings-mode-tab"
          key={modeValue}
          value={modeValue}
        >
          <span className="inline-flex size-4 shrink-0 items-center justify-center rounded-sm bg-primary text-primary-foreground">
            <Icon aria-hidden="true" className="size-3" />
          </span>
          <span className="truncate">{label}</span>
        </MenuPrimitive.RadioItem>
      ))}
    </MenuRadioGroup>
  )
}

/** Divisão nomeada dentro do `ViewSettings`. */
export function ViewSettingsSection({ children, label }: Readonly<ViewSettingsSectionProps>): ReactElement {
  return (
    <MenuGroup>
      <MenuGroupLabel className="px-2 pt-2.5 pb-1.5">{label}</MenuGroupLabel>
      {children}
    </MenuGroup>
  )
}
