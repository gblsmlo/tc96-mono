'use client'

import { DotsSixVerticalIcon, XIcon } from '@phosphor-icons/react'
import { Button, type ButtonProps } from '@tc96/ui/button'
import { Menu, MenuGroup, MenuGroupLabel, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from '@tc96/ui/menu'
import { cn } from '@tc96/ui/lib/cn'
import { Fragment, type ReactNode } from 'react'
import { useMovableOffset } from '../hooks/use-movable-offset'
import { isRestingOffset } from '../lib/offset'

export interface ActionBarContext<TData = unknown> {
  /** Number of selected records. */
  selectedCount: number
  /** The selected records. */
  selectedRows: readonly TData[]
}

export interface ActionBarItem<TData = unknown> {
  /** Disables the action. */
  disabled?: boolean
  /** Icon shown before the label. */
  icon?: ReactNode
  /** Stable key; the label is used when missing. */
  id?: string
  /** Text of the action, also its accessible name. */
  label: string
  /** Called with the selection context when the action is chosen. */
  onSelect?: (context: ActionBarContext<TData>) => void
  /** Keyboard hint shown in a submenu row. */
  shortcut?: string
  /** Turns the action into a menu of grouped actions. */
  submenu?: ActionBarGroup<TData>[]
  /** Look of the action. */
  variant?: 'default' | 'primary' | 'destructive'
}

export interface ActionBarGroup<TData = unknown> {
  /** Stable key; the label, or the item keys joined, is used when missing. */
  id?: string
  /** Actions of the group. */
  items: ActionBarItem<TData>[]
  /** Title of the group, shown inside submenus. */
  label?: string
}

export interface ActionBarProps<TData = unknown> {
  /** Groups of actions, separated by a divider. */
  actions: ActionBarGroup<TData>[]
  /** Extra classes for the bar. */
  className?: string
  /** Accessible name of the clear selection button. */
  clearSelectionLabel?: string
  /** Writes the selection summary from the selected count. */
  formatSelection?: (count: number) => string
  /** Accessible name of the toolbar. */
  label?: string
  /** Accessible name of the move handle, shown only with `storageKey`. */
  moveLabel?: string
  /** Message shown above the bar. */
  notice?: string
  /** Called by the clear button, which only shows with a handler. */
  onClearSelection?: () => void
  /** Number of selected records. The bar renders nothing below one. */
  selectedCount: number
  /** The selected records, passed to every action. */
  selectedRows?: readonly TData[]
  /**
   * localStorage key that turns the grip into a move handle: dragging it or
   * pressing the arrow keys (Shift for bigger steps) moves the bar within the
   * screen, and the position is saved under this key and restored on the next
   * render. Home or a double click returns the bar to where the caller placed
   * it and removes the key.
   */
  storageKey?: string
}

function selectionLabel(count: number) {
  return `${count} selecionado${count === 1 ? '' : 's'}`
}

function actionKey<TData>(action: ActionBarItem<TData>) {
  return action.id ?? action.label
}

function groupKey<TData>(group: ActionBarGroup<TData>) {
  return group.id ?? group.label ?? group.items.map((action) => actionKey(action)).join('|')
}

function buttonAppearance(variant: ActionBarItem['variant'] = 'default'): Pick<ButtonProps, 'className' | 'variant'> {
  if (variant === 'primary') return { variant: 'default' }
  if (variant === 'destructive') return { className: 'text-destructive-foreground', variant: 'ghost' }
  return { variant: 'ghost' }
}

function ActionItem<TData>({
  action,
  context,
}: Readonly<{
  action: ActionBarItem<TData>
  context: ActionBarContext<TData>
}>): ReactNode {
  const content = (
    <>
      {action.icon}
      <span>{action.label}</span>
      {action.shortcut ? <kbd className="ms-auto text-xs">{action.shortcut}</kbd> : null}
    </>
  )

  if (action.submenu) {
    return (
      <Menu modal={false}>
        <MenuTrigger
          aria-label={action.label}
          disabled={action.disabled}
          render={
            <Button
              aria-label={action.label}
              disabled={action.disabled}
              size="sm"
              {...buttonAppearance(action.variant)}
            />
          }
        >
          {content}
        </MenuTrigger>
        <MenuPopup align="center" side="top" sideOffset={8}>
          {action.submenu.map((group, groupIndex) => (
            <Fragment key={groupKey(group)}>
              {groupIndex > 0 ? <MenuSeparator /> : null}
              <MenuGroup>
                {group.label ? <MenuGroupLabel>{group.label}</MenuGroupLabel> : null}
                {group.items.map((item) => (
                  <MenuItem
                    disabled={item.disabled}
                    key={actionKey(item)}
                    onClick={() => item.onSelect?.(context)}
                    variant={item.variant === 'destructive' ? 'destructive' : 'default'}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                    {item.shortcut ? <kbd className="ms-auto text-xs">{item.shortcut}</kbd> : null}
                  </MenuItem>
                ))}
              </MenuGroup>
            </Fragment>
          ))}
        </MenuPopup>
      </Menu>
    )
  }

  return (
    <Button
      aria-label={action.label}
      disabled={action.disabled}
      onClick={() => action.onSelect?.(context)}
      size="sm"
      title={action.label}
      {...buttonAppearance(action.variant)}
    >
      {content}
    </Button>
  )
}

/** Floating toolbar with the actions available for the current selection. */
export function ActionBar<TData = unknown>({
  actions,
  className,
  clearSelectionLabel = 'Limpar seleção',
  formatSelection = selectionLabel,
  label = 'Ações dos itens selecionados',
  moveLabel = 'Mover barra de ações',
  notice,
  onClearSelection,
  selectedCount,
  selectedRows = [],
  storageKey,
}: Readonly<ActionBarProps<TData>>): ReactNode {
  const visible = selectedCount >= 1
  const { dragging, handleProps, offset, rootRef } = useMovableOffset<HTMLDivElement>(storageKey, visible)

  if (!visible) return null

  const rootProps = {
    'data-dragging': dragging || undefined,
    ref: rootRef,
    style: isRestingOffset(offset) ? undefined : { translate: `${offset.x}px ${offset.y}px` },
  }

  const context: ActionBarContext<TData> = {
    selectedCount,
    selectedRows,
  }

  const bar = (
    <div
      {...(notice ? {} : rootProps)}
      aria-label={label}
      className={cn(
        'flex min-h-11 w-fit max-w-full items-center gap-1 overflow-x-auto rounded-xl border bg-popover px-2 py-1 text-popover-foreground shadow-(shadow:--popover-shadow)',
        className,
      )}
      data-slot="action-bar"
      role="toolbar"
    >
      {storageKey ? (
        <Button
          {...handleProps}
          aria-label={moveLabel}
          className={cn('shrink-0 touch-none', dragging ? 'cursor-grabbing' : 'cursor-grab')}
          data-slot="action-bar-handle"
          size="icon-sm"
          title={moveLabel}
          variant="ghost"
        >
          <DotsSixVerticalIcon aria-hidden="true" className="text-muted-foreground" />
        </Button>
      ) : (
        <DotsSixVerticalIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      )}
      <span className="shrink-0 whitespace-nowrap px-1 font-medium text-sm">{formatSelection(selectedCount)}</span>
      {actions.map((group, groupIndex) => (
        <div className="flex items-center gap-0.5" key={groupKey(group)}>
          {groupIndex > 0 ? (
            <hr aria-orientation="vertical" className="ms-1 me-1.5 h-5 w-px border-0 bg-border" />
          ) : null}
          {group.items.map((action) => (
            <ActionItem action={action} context={context} key={actionKey(action)} />
          ))}
        </div>
      ))}
      {onClearSelection ? (
        <Button
          aria-label={clearSelectionLabel}
          onClick={onClearSelection}
          size="icon-sm"
          title={clearSelectionLabel}
          variant="ghost"
        >
          <XIcon aria-hidden="true" />
        </Button>
      ) : null}
    </div>
  )

  if (!notice) return bar

  return (
    <div {...rootProps} className="flex w-fit max-w-full flex-col items-center gap-2">
      <output
        className="block max-w-full rounded-md border bg-popover px-3 py-1.5 text-center text-muted-foreground text-sm shadow-(shadow:--popover-shadow)"
        data-slot="action-bar-notice"
      >
        {notice}
      </output>
      {bar}
    </div>
  )
}
