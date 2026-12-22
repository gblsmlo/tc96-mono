'use client'

import { CaretDownIcon, DotsThreeIcon, PlusIcon } from '@phosphor-icons/react'
import { Button } from '@tc96/ui/button'
import { Menu, MenuPopup, MenuTrigger } from '@tc96/ui/menu'
import { Popover, PopoverClose, PopoverPopup, PopoverTrigger } from '@tc96/ui/popover'
import { Skeleton } from '@tc96/ui/skeleton'
import { ToolbarButton } from '@tc96/ui/toolbar'
import { cn } from '@tc96/ui/lib/cn'
import type { ReactElement, ReactNode } from 'react'
import { createContext, useContext, useState } from 'react'

/*
 * O seletor é um popover, não um menu: ele reúne um campo de busca e, em cada
 * view, um botão de opções, e um `role="menu"` não pode conter nenhum dos dois.
 * Escolher uma view, criar outra ou usar uma opção fecha o popover.
 */
const ViewSwitcherCloseContext = createContext<() => void>(() => undefined)

const triggerVariants = {
  default: 'secondary',
  ghost: 'ghost',
} as const

/** Button variant of the trigger. */
export type ViewSwitcherMenuVariant = keyof typeof triggerVariants

export interface ViewSwitcherMenuProps {
  /** Popup content: search, items and the create action. */
  children: ReactNode
  /** Extra classes for the trigger. */
  className?: string
  /** Icon shown before the label. */
  icon?: ReactNode
  /** Name of the active view, shown on the trigger and used as the name of the popup. */
  label: string
  /** Button variant of the trigger. Defaults to `default`. */
  variant?: ViewSwitcherMenuVariant
}

/** Gatilho com a view ativa e popup alinhado ao início da toolbar. */
export function ViewSwitcherMenu({
  children,
  className,
  icon,
  label,
  variant = 'default',
}: Readonly<ViewSwitcherMenuProps>): ReactElement {
  const [open, setOpen] = useState(false)

  return (
    <Popover onOpenChange={setOpen} open={open}>
      <PopoverTrigger
        render={
          <ToolbarButton render={<Button className={className} type="button" variant={triggerVariants[variant]} />} />
        }
      >
        {icon ? <span className="-mx-0.5 shrink-0">{icon}</span> : null}
        <span className="min-w-0 truncate font-medium">{label}</span>
        <CaretDownIcon aria-hidden="true" className="shrink-0" />
      </PopoverTrigger>
      <PopoverPopup align="start" aria-label={label} className="w-72">
        <ViewSwitcherCloseContext.Provider value={() => setOpen(false)}>
          <div className="flex flex-col gap-1">{children}</div>
        </ViewSwitcherCloseContext.Provider>
      </PopoverPopup>
    </Popover>
  )
}

export interface ViewSwitcherSearchProps {
  /** Accessible name of the search box. */
  label?: string
  /** Called with the text as it changes. */
  onValueChange: (value: string) => void
  /** Placeholder text. */
  placeholder?: string
  /** Text of the search box. */
  value: string
}

/** Search box that filters the views listed in the popup. */
export function ViewSwitcherSearch({
  label = 'Buscar views',
  onValueChange,
  placeholder = 'Buscar views...',
  value,
}: Readonly<ViewSwitcherSearchProps>): ReactElement {
  return (
    <div className="pb-1" data-slot="view-switcher-search">
      <input
        aria-label={label}
        className="h-8 w-full rounded-md bg-transparent px-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        onChange={(event) => onValueChange(event.target.value)}
        placeholder={placeholder}
        type="search"
        value={value}
      />
    </div>
  )
}

export interface ViewSwitcherItemsProps {
  /** The `ViewSwitcherItem` rows of the group. */
  children?: ReactNode
  /** Label of the group. */
  label?: string
  /** Shows skeleton rows instead of the children. */
  loading?: boolean
  /** Number of skeleton rows while loading. */
  loadingItemCount?: number
}

/** A labeled group of views inside the popup. */
export function ViewSwitcherItems({
  children,
  label = 'Views',
  loading = false,
  loadingItemCount = 3,
}: Readonly<ViewSwitcherItemsProps>): ReactElement {
  return (
    <fieldset
      aria-busy={loading || undefined}
      aria-label={label}
      className="m-0 flex min-w-0 flex-col gap-0.5 border-0 p-0"
      data-slot="view-switcher-items"
    >
      {children}
      {loading
        ? Array.from({ length: loadingItemCount }, (_, position) => `loading-${position + 1}`).map((key) => (
            <div aria-hidden="true" className="flex h-8 items-center gap-2 px-2.5 sm:h-7" key={key}>
              <Skeleton className="size-4 shrink-0 rounded-sm" />
              <Skeleton className="h-3.5 flex-1" />
            </div>
          ))
        : null}
    </fieldset>
  )
}

export interface ViewSwitcherItemProps {
  'aria-label'?: string
  /** Number shown at the end of the row. */
  count?: number | string
  /** Icon shown before the label. */
  icon?: ReactNode
  /** Name of the view. */
  label: string
  /** Called when the view is chosen. */
  onSelect: () => void
  /** Content of the options menu of the row, such as favorite, duplicate and delete. */
  options?: ReactNode
  /** Accessible name of the options menu. */
  optionsLabel?: string
  /** Marks the row as the active view. */
  selected?: boolean
}

/** One saved view in the popup, with an optional count and options menu. */
export function ViewSwitcherItem({
  'aria-label': ariaLabel,
  count,
  icon,
  label,
  onSelect,
  options,
  optionsLabel = `Opções de ${label}`,
  selected = false,
}: Readonly<ViewSwitcherItemProps>): ReactElement {
  const close = useContext(ViewSwitcherCloseContext)

  return (
    <div
      className={cn('flex min-w-0 items-center rounded-lg', selected && 'bg-accent/60')}
      data-selected={selected ? '' : undefined}
      data-slot="view-switcher-item"
    >
      <PopoverClose
        aria-current={selected ? 'true' : undefined}
        aria-label={ariaLabel}
        onClick={onSelect}
        render={<Button className="min-w-0 flex-1 justify-start gap-2" size="sm" type="button" variant="ghost" />}
      >
        {icon ? <span className="-mx-0.5 shrink-0">{icon}</span> : null}
        <span className="truncate">{label}</span>
        {count === undefined ? null : (
          <span
            aria-hidden="true"
            className="ms-auto shrink-0 text-muted-foreground text-xs tabular-nums"
            data-slot="view-switcher-item-count"
          >
            {count}
          </span>
        )}
      </PopoverClose>
      {options ? (
        <Menu
          onOpenChange={(menuOpen, details) => {
            if (!menuOpen && details.reason === 'item-press') close()
          }}
        >
          <MenuTrigger aria-label={optionsLabel} render={<Button size="icon-sm" type="button" variant="ghost" />}>
            <DotsThreeIcon aria-hidden="true" className="size-4" />
          </MenuTrigger>
          <MenuPopup align="start" className="w-64" side="right">
            {options}
          </MenuPopup>
        </Menu>
      ) : null}
    </div>
  )
}

export interface ViewSwitcherCreateProps {
  /** Text of the create action. */
  label?: string
  /** Called when the action is pressed. */
  onClick: () => void
}

/** Action at the end of the popup that creates a new view. */
export function ViewSwitcherCreate({
  label = 'Criar nova view',
  onClick,
}: Readonly<ViewSwitcherCreateProps>): ReactElement {
  return (
    <PopoverClose
      data-slot="view-switcher-create"
      onClick={onClick}
      render={<Button className="w-full justify-start gap-2.5" size="sm" type="button" variant="ghost" />}
    >
      <PlusIcon aria-hidden="true" />
      {label}
    </PopoverClose>
  )
}
