'use client'

import { Dialog as CommandDialogPrimitive } from '@base-ui/react/dialog'
import { MagnifyingGlassIcon } from '@phosphor-icons/react'
import {
  Autocomplete,
  AutocompleteCollection,
  AutocompleteEmpty,
  AutocompleteGroup,
  AutocompleteGroupLabel,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
  AutocompleteSeparator,
} from '@tc96/ui/autocomplete'
import { cn } from '@tc96/ui/lib/cn'
import type * as React from 'react'

/**
 * The root of a command palette in a dialog: holds the open state and renders no element of its own.
 * Compose it with `CommandDialogTrigger` and `CommandDialogPopup`, which holds a `Command`.
 */
export const CommandDialog: typeof CommandDialogPrimitive.Root = CommandDialogPrimitive.Root

/** The portal the dialog renders into; `CommandDialogPopup` already includes it. */
export const CommandDialogPortal: typeof CommandDialogPrimitive.Portal = CommandDialogPrimitive.Portal

/** Creates a handle that links a `CommandDialogTrigger` to a `CommandDialog` that is not its parent. */
export const CommandCreateHandle: typeof CommandDialogPrimitive.createHandle = CommandDialogPrimitive.createHandle

/** A button that opens the dialog; style it with `render`, for example with a `Button`. */
export function CommandDialogTrigger(props: CommandDialogPrimitive.Trigger.Props): React.ReactElement {
  return <CommandDialogPrimitive.Trigger data-slot="command-dialog-trigger" {...props} />
}

/** The dimmed, blurred layer behind the popup. */
export function CommandDialogBackdrop({
  className,
  ...props
}: CommandDialogPrimitive.Backdrop.Props): React.ReactElement {
  return (
    <CommandDialogPrimitive.Backdrop
      className={cn(
        'fixed inset-0 z-50 bg-black/32 backdrop-blur-sm transition-all duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0 supports-[-webkit-touch-callout:none]:absolute',
        className,
      )}
      data-slot="command-dialog-backdrop"
      {...props}
    />
  )
}

/** The fixed container that places the popup near the top of the screen. */
export function CommandDialogViewport({
  className,
  ...props
}: CommandDialogPrimitive.Viewport.Props): React.ReactElement {
  return (
    <CommandDialogPrimitive.Viewport
      className={cn(
        'fixed inset-0 z-50 flex flex-col items-center px-4 py-[max(--spacing(4),4vh)] sm:py-[10vh]',
        className,
      )}
      data-slot="command-dialog-viewport"
      {...props}
    />
  )
}

/**
 * The dialog surface: a portal, a backdrop, a viewport and the popup, in that order.
 * Give it an `aria-label`, since the dialog has no visible title; nested dialogs shrink and shift the popup behind them.
 */
export function CommandDialogPopup({
  className,
  children,
  portalProps,
  ...props
}: CommandDialogPrimitive.Popup.Props & {
  /** Props of the portal the popup renders into. */
  portalProps?: CommandDialogPrimitive.Portal.Props
}): React.ReactElement {
  return (
    <CommandDialogPortal {...portalProps}>
      <CommandDialogBackdrop />
      <CommandDialogViewport>
        <CommandDialogPrimitive.Popup
          className={cn(
            'relative row-start-2 flex max-h-105 min-h-0 w-full min-w-0 max-w-xl -translate-y-[calc(1.25rem*var(--nested-dialogs))] scale-[calc(1-0.1*var(--nested-dialogs))] flex-col rounded-2xl border bg-popover not-dark:bg-clip-padding text-popover-foreground opacity-[calc(1-0.1*var(--nested-dialogs))] shadow-(shadow:--popover-shadow) outline-none transition-[scale,opacity,translate] duration-200 ease-in-out will-change-transform before:pointer-events-none before:absolute before:inset-0 before:rounded-[calc(var(--radius-2xl)-1px)] before:bg-muted/72 before:shadow-[0_1px_--theme(--color-black/4%)] data-nested:data-ending-style:translate-y-8 data-nested:data-starting-style:translate-y-8 data-nested-dialog-open:origin-top data-ending-style:scale-98 data-starting-style:scale-98 data-ending-style:opacity-0 data-starting-style:opacity-0 **:data-[slot=scroll-area-viewport]:data-has-overflow-y:pe-1 dark:before:shadow-[0_-1px_--theme(--color-white/6%)]',
            className,
          )}
          data-slot="command-dialog-popup"
          {...props}
        >
          {children}
        </CommandDialogPrimitive.Popup>
      </CommandDialogViewport>
    </CommandDialogPortal>
  )
}

/**
 * The command list: an always-open, inline `Autocomplete` that filters its items as the user types.
 * The first match is highlighted and stays highlighted, so Enter runs it; the arrow keys move the highlight.
 * Compose it with `CommandInput`, `CommandPanel` and `CommandList`, on the page or inside `CommandDialogPopup`.
 */
export function Command({
  autoHighlight = 'always',
  keepHighlight = true,
  ...props
}: React.ComponentProps<typeof Autocomplete>): React.ReactElement {
  return <Autocomplete autoHighlight={autoHighlight} inline keepHighlight={keepHighlight} open {...props} />
}

/** The search field, focused on mount, with a search icon and no border. It is the combobox of the list: give it an `aria-label`. */
export function CommandInput({
  className,
  placeholder = undefined,
  ...props
}: React.ComponentProps<typeof AutocompleteInput>): React.ReactElement {
  return (
    <div className="px-2.5 py-1.5">
      <AutocompleteInput
        autoFocus
        className={cn(
          'border-transparent! bg-transparent! shadow-none before:hidden has-focus-visible:ring-0',
          className,
        )}
        placeholder={placeholder}
        size="lg"
        startAddon={<MagnifyingGlassIcon aria-hidden="true" />}
        {...props}
      />
    </div>
  )
}

/** The scrollable list of items or groups; with `items` on `Command`, its child is a render function. */
export function CommandList({
  className,
  ...props
}: React.ComponentProps<typeof AutocompleteList>): React.ReactElement {
  return (
    <AutocompleteList
      className={cn('not-empty:scroll-py-2 not-empty:p-2', className)}
      data-slot="command-list"
      {...props}
    />
  )
}

/** The message shown when the filter leaves no item; it takes no space otherwise. */
export function CommandEmpty({
  className,
  ...props
}: React.ComponentProps<typeof AutocompleteEmpty>): React.ReactElement {
  return <AutocompleteEmpty className={cn('not-empty:py-6', className)} data-slot="command-empty" {...props} />
}

/** The bordered surface around `CommandEmpty` and `CommandList`; round at the bottom unless a `CommandFooter` follows it. */
export function CommandPanel({ className, ...props }: React.ComponentProps<'div'>): React.ReactElement {
  return (
    <div
      className={cn(
        'relative -mx-px not-has-[+[data-slot=command-footer]]:-mb-px min-h-0 rounded-t-xl not-has-[+[data-slot=command-footer]]:rounded-b-2xl border border-b-0 bg-popover bg-clip-padding shadow-(shadow:--card-shadow) [clip-path:inset(0_1px)] not-has-[+[data-slot=command-footer]]:[clip-path:inset(0_1px_1px_1px_round_0_0_calc(var(--radius-2xl)-1px)_calc(var(--radius-2xl)-1px))] before:pointer-events-none before:absolute before:inset-0 before:rounded-t-[calc(var(--radius-xl)-1px)] **:data-[slot=scroll-area-scrollbar]:mt-2',
        className,
      )}
      {...props}
    />
  )
}

/** Groups items under a `CommandGroupLabel`. */
export function CommandGroup({
  className,
  ...props
}: React.ComponentProps<typeof AutocompleteGroup>): React.ReactElement {
  return <AutocompleteGroup className={className} data-slot="command-group" {...props} />
}

/** The heading of a `CommandGroup`, which names the group for assistive technology. */
export function CommandGroupLabel({
  className,
  ...props
}: React.ComponentProps<typeof AutocompleteGroupLabel>): React.ReactElement {
  return <AutocompleteGroupLabel className={className} data-slot="command-group-label" {...props} />
}

/** Renders the items of one group inside a `CommandGroup`, so the filter applies per group. */
export const CommandCollection = AutocompleteCollection

/** One command. Press or Enter runs it through `onClick`; a disabled item stays listed but cannot run. */
export function CommandItem({
  className,
  ...props
}: React.ComponentProps<typeof AutocompleteItem>): React.ReactElement {
  return <AutocompleteItem className={cn('py-1.5', className)} data-slot="command-item" {...props} />
}

/** A rule between groups. */
export function CommandSeparator({
  className,
  ...props
}: React.ComponentProps<typeof AutocompleteSeparator>): React.ReactElement {
  return <AutocompleteSeparator className={cn('my-2', className)} data-slot="command-separator" {...props} />
}

/** A keyboard hint pushed to the end of an item, in a `kbd` element. */
export function CommandShortcut({ className, ...props }: React.ComponentProps<'kbd'>): React.ReactElement {
  return (
    <kbd
      className={cn(
        'ms-auto font-medium font-sans text-muted-foreground/96 text-xs tracking-widest in-data-highlighted:text-muted-foreground',
        className,
      )}
      data-slot="command-shortcut"
      {...props}
    />
  )
}

/** A bar under the panel for hints, such as the navigation keys. */
export function CommandFooter({ className, ...props }: React.ComponentProps<'div'>): React.ReactElement {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-2 rounded-b-[calc(var(--radius-2xl)-1px)] border-t px-5 py-3 text-muted-foreground text-xs',
        className,
      )}
      data-slot="command-footer"
      {...props}
    />
  )
}

export { CommandDialogPrimitive }
