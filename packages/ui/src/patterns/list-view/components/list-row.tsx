import { CaretDownIcon, CaretRightIcon } from '@phosphor-icons/react'
import { Button } from '@tc96/ui/button'
import { Checkbox } from '@tc96/ui/checkbox'
import { cn } from '@tc96/ui/lib/cn'
import {
  type ComponentPropsWithoutRef,
  createContext,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  useContext,
} from 'react'
import { interactiveControls, interactiveDescendants } from '../../layout-shared/lib/interactive-descendants'
import type { CollectionDensity } from '../../layout-shared/types/density'

export const ListRowHeadingLevelContext = createContext<2 | 3>(3)

export interface ListRowTree {
  readonly depth: number
  readonly expandable: boolean
  readonly expanded: boolean
  readonly label: string
  readonly onExpandedChange: (expanded: boolean) => void
}

export const ListRowTreeContext = createContext<ListRowTree | null>(null)

const EXPAND_INDENT_PX = 20

export type { CollectionDensity }

/** Props of `ListRow`. */
export interface ListRowProps extends ComponentPropsWithoutRef<'article'> {
  /** Row height, shared with the tables. */
  density?: CollectionDensity
  /** Adds the hover fill; set it when the row holds a `ListRowOpenTrigger`. */
  interactive?: boolean
  /**
   * Paints the row as selected and sets `data-state="selected"`; the
   * selection state is the consumer's.
   */
  selected?: boolean
}
export type ListRowActionProps = ComponentPropsWithoutRef<'div'>
export type ListRowBodyProps = ComponentPropsWithoutRef<'div'>
export type ListRowContentProps = ComponentPropsWithoutRef<'div'>
export type ListRowDescriptionProps = ComponentPropsWithoutRef<'span'>
export type ListRowExpandToggleProps = ComponentPropsWithoutRef<'span'>
/** Props of `ListRowField`. */
export interface ListRowFieldProps extends ComponentPropsWithoutRef<'div'> {
  /** Shows the field below `lg`. */
  always?: boolean
  /** Spaces its children like the `ListViewHeaderCell`s, so each one sits under its header column. */
  columns?: boolean
}
export type ListRowFooterProps = ComponentPropsWithoutRef<'footer'>
export type ListRowHeaderProps = ComponentPropsWithoutRef<'header'>
export type ListRowLeadingProps = ComponentPropsWithoutRef<'div'>
/** Props of `ListRowSelect`. */
export interface ListRowSelectProps extends Omit<ComponentPropsWithoutRef<typeof Checkbox>, 'children'> {
  /**
   * Media that the checkbox replaces on hover, focus, checked and touch;
   * without it the checkbox is plain.
   */
  children?: ReactNode
}
export type ListRowTitleProps = ComponentPropsWithoutRef<'h3'>
export type ListRowOpenTriggerProps = ComponentPropsWithoutRef<'button'>
export type ListRowTrailingProps = ComponentPropsWithoutRef<'div'>

function openFromPlainArea(event: MouseEvent<HTMLDivElement>) {
  const area = event.currentTarget
  const target = event.target

  if (event.defaultPrevented || !(target instanceof Element) || !area.contains(target)) {
    return
  }

  const control = target.closest(interactiveControls)

  if (control && area.contains(control)) return

  area
    .closest('[data-slot="list-row"]')
    ?.querySelector<HTMLButtonElement>('[data-slot="list-row-open-trigger"]')
    ?.click()
}

function PlainArea({ className, onClick, ...props }: ComponentPropsWithoutRef<'div'>): ReactElement {
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: a mouse-only mirror of the stretched title trigger, which is the keyboard path
    <div
      className={cn('pointer-events-none relative z-10', interactiveDescendants, className)}
      onClick={onClick ?? openFromPlainArea}
      {...props}
    />
  )
}

const listRowDensity: Record<CollectionDensity, string> = {
  comfortable: 'min-h-14 py-3',
  compact: 'py-1.5',
  medium: 'min-h-11 py-2',
}

/**
 * The structural row of the list: an `article` with slots and no content
 * props. The consumer fills the slots.
 */
export function ListRow({
  className,
  density = 'medium',
  interactive = true,
  selected = false,
  ...props
}: ListRowProps): ReactElement {
  const tree = useContext(ListRowTreeContext)

  return (
    <article
      className={cn(
        'group/list-row relative flex min-h-9 min-w-0 items-center gap-3 overflow-hidden rounded-lg px-1.5',
        listRowDensity[density],
        interactive && 'hover:bg-muted/50',
        selected && 'bg-muted hover:bg-muted',
        className,
      )}
      data-density={density}
      data-depth={tree?.depth}
      data-interactive={interactive ? '' : undefined}
      data-slot="list-row"
      data-state={selected ? 'selected' : undefined}
      {...props}
    />
  )
}

/**
 * Selection checkbox of the row, optionally swapped with its leading media.
 */
export function ListRowSelect({ children, className, ...props }: ListRowSelectProps): ReactElement {
  if (!children)
    return (
      <span className={cn('me-3 flex shrink-0 items-center', className)} data-slot="list-row-select">
        <Checkbox {...props} />
      </span>
    )

  return (
    <span
      className={cn('group/list-row-select grid shrink-0 place-items-center', className)}
      data-reveal=""
      data-slot="list-row-select"
    >
      <span
        className="col-start-1 row-start-1 flex transition-opacity group-focus-within/list-row:opacity-0 group-hover/list-row:opacity-0 group-has-[[data-checked]]/list-row-select:opacity-0 pointer-coarse:opacity-0"
        data-slot="list-row-select-media"
      >
        {children}
      </span>
      <span className="col-start-1 row-start-1 flex opacity-0 transition-opacity group-focus-within/list-row:opacity-100 group-hover/list-row:opacity-100 group-has-[[data-checked]]/list-row-select:opacity-100 pointer-coarse:opacity-100">
        <Checkbox {...props} />
      </span>
    </span>
  )
}

/**
 * The caret that expands and collapses the row's sub-rows, indented 20px per
 * depth. It renders only inside a `ListView` with `getSubRecords`; a row with
 * no sub-rows keeps an empty space of the same size, so every title lines up.
 */
export function ListRowExpandToggle({ className, style, ...props }: ListRowExpandToggleProps): ReactElement | null {
  const tree = useContext(ListRowTreeContext)

  if (tree === null) return null

  return (
    <span
      className={cn('pointer-events-none relative z-10 -me-2 flex shrink-0 items-center', className)}
      data-depth={tree.depth}
      data-slot="list-row-expand"
      style={{ paddingInlineStart: tree.depth * EXPAND_INDENT_PX, ...style }}
      {...props}
    >
      {tree.expandable ? (
        <Button
          aria-expanded={tree.expanded}
          aria-label={tree.label}
          className="pointer-events-auto"
          data-slot="list-row-expand-toggle"
          onClick={() => tree.onExpandedChange(!tree.expanded)}
          size="icon-xs"
          type="button"
          variant="ghost"
        >
          {tree.expanded ? <CaretDownIcon aria-hidden="true" /> : <CaretRightIcon aria-hidden="true" />}
        </Button>
      ) : (
        <span aria-hidden="true" className="size-7 shrink-0 sm:size-6" />
      )}
    </span>
  )
}

/** Header of a single-line row: title and content side by side. */
export function ListRowHeader({ className, ...props }: ListRowHeaderProps): ReactElement {
  return (
    <header
      className={cn('flex min-w-0 flex-1 items-center gap-2', className)}
      data-slot="list-row-header"
      {...props}
    />
  )
}

/** Leading area for an icon or avatar. */
export function ListRowLeading({ className, ...props }: ListRowLeadingProps): ReactElement {
  return (
    <PlainArea className={cn('flex shrink-0 items-center gap-1', className)} data-slot="list-row-leading" {...props} />
  )
}

/** Main column holding the title and description. */
export function ListRowBody({ className, ...props }: ListRowBodyProps): ReactElement {
  return <div className={cn('flex min-w-80 flex-1 flex-col gap-0.5', className)} data-slot="list-row-body" {...props} />
}

/** Title of the row, a heading. */
export function ListRowTitle({ className, ...props }: ListRowTitleProps): ReactElement {
  const Heading = useContext(ListRowHeadingLevelContext) === 2 ? 'h2' : 'h3'

  return (
    <Heading className={cn('min-w-0 truncate font-medium text-sm', className)} data-slot="list-row-title" {...props} />
  )
}

/** Button stretched over the row that opens it. */
export function ListRowOpenTrigger({ className, ...props }: ListRowOpenTriggerProps): ReactElement {
  return (
    <button
      className={cn(
        'min-w-0 truncate text-start outline-none after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:ring-2 focus-visible:after:ring-ring',
        className,
      )}
      data-slot="list-row-open-trigger"
      type="button"
      {...props}
    />
  )
}

/** Secondary text under the title. */
export function ListRowDescription({ className, ...props }: ListRowDescriptionProps): ReactElement {
  return (
    <span
      className={cn('min-w-0 truncate text-muted-foreground text-sm tabular-nums', className)}
      data-slot="list-row-description"
      {...props}
    />
  )
}

/** Inline content of a single-line row. */
export function ListRowContent({ className, ...props }: ListRowContentProps): ReactElement {
  return (
    <div
      className={cn('flex min-w-0 flex-1 items-center gap-1 truncate text-muted-foreground text-sm', className)}
      data-slot="list-row-content"
      {...props}
    />
  )
}

/** Footer of a single-line row. */
export function ListRowFooter({ className, ...props }: ListRowFooterProps): ReactElement {
  return (
    <footer
      className={cn('ms-auto flex shrink-0 items-center gap-2 text-muted-foreground text-sm tabular-nums', className)}
      data-slot="list-row-footer"
      {...props}
    />
  )
}

/** Trailing area holding fields and the action. */
export function ListRowTrailing({ className, ...props }: ListRowTrailingProps): ReactElement {
  return (
    <div
      className={cn('ms-auto flex shrink-0 items-center gap-2', className)}
      data-slot="list-row-trailing"
      {...props}
    />
  )
}

/** A property area of the row; hidden below `lg` unless `always`. */
export function ListRowField({
  always = false,
  className,
  columns = false,
  ...props
}: ListRowFieldProps): ReactElement {
  return (
    <PlainArea
      className={cn(
        'shrink-0 items-center *:leading-none',
        columns ? 'gap-3' : 'gap-4',
        always ? 'flex' : 'hidden lg:flex',
        className,
      )}
      data-slot="list-row-field"
      {...props}
    />
  )
}

/** Action slot above the open trigger. */
export function ListRowAction({ className, ...props }: ListRowActionProps): ReactElement {
  return (
    <div
      className={cn('relative z-10 -me-1.5 flex shrink-0 items-center gap-1', className)}
      data-slot="list-row-action"
      {...props}
    />
  )
}
