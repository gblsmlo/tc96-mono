'use client'

import { ScrollArea as ScrollAreaPrimitive } from '@base-ui/react/scroll-area'
import type React from 'react'
import { cn } from '@tc96/ui/lib/cn'

export interface ScrollAreaProps extends ScrollAreaPrimitive.Root.Props {
  /** When true, fades the edges of the viewport by up to 1.5rem where content is cut off. */
  scrollFade?: boolean
  /** When true, reserves 0.625rem of padding on the side of each scrollbar that has overflow, so content never sits under it. */
  scrollbarGutter?: boolean
  /** When true, the content wrapper takes the full size of the viewport, so a child can fill it. */
  fill?: boolean
  /** When true (the default), sets `min-width: 0` on the content wrapper so long content scrolls instead of widening the area. */
  clampContentMinWidth?: boolean
  /** When true, scrolling to the end of the area does not scroll the page behind it. */
  overscrollContain?: boolean
  /** Props for the viewport, the element that scrolls. It takes `data-*` attributes and a `className`. */
  viewportProps?: Omit<ScrollAreaPrimitive.Viewport.Props, 'children'> & {
    [attribute: `data-${string}`]: string | undefined
  }
  /** Props for the content wrapper inside the viewport. */
  contentProps?: Omit<ScrollAreaPrimitive.Content.Props, 'children'>
  /** Props for the vertical scrollbar. */
  verticalScrollbarProps?: Omit<ScrollAreaPrimitive.Scrollbar.Props, 'orientation'>
}

/**
 * A scrollable region with a styled viewport, a vertical and a horizontal scrollbar and a corner.
 * It fills its parent (`size-full min-h-0`), so the parent must give it a height for the vertical scrollbar to appear.
 * The scrollbars show on hover and while scrolling. The viewport is focusable, so keyboard users can scroll it.
 */
export function ScrollArea({
  className,
  children,
  scrollFade = false,
  scrollbarGutter = false,
  fill = false,
  clampContentMinWidth = true,
  overscrollContain = false,
  viewportProps,
  contentProps,
  verticalScrollbarProps,
  ...props
}: ScrollAreaProps): React.ReactElement {
  const { className: viewportClassName, ...viewportRest } = viewportProps ?? {}
  const { className: contentClassName, ...contentRest } = contentProps ?? {}

  return (
    <ScrollAreaPrimitive.Root className={cn('size-full min-h-0', className)} {...props}>
      <ScrollAreaPrimitive.Viewport
        className={cn(
          'h-full rounded-[inherit] outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background',
          overscrollContain && 'data-has-overflow-y:overscroll-y-contain data-has-overflow-x:overscroll-x-contain',
          scrollFade &&
            'mask-t-from-[calc(100%-min(var(--fade-size),var(--scroll-area-overflow-y-start)))] mask-b-from-[calc(100%-min(var(--fade-size),var(--scroll-area-overflow-y-end)))] mask-l-from-[calc(100%-min(var(--fade-size),var(--scroll-area-overflow-x-start)))] mask-r-from-[calc(100%-min(var(--fade-size),var(--scroll-area-overflow-x-end)))] [--fade-size:1.5rem]',
          scrollbarGutter && 'data-has-overflow-y:pe-2.5 data-has-overflow-x:pb-2.5',
          typeof viewportClassName === 'string' && viewportClassName,
        )}
        data-slot="scroll-area-viewport"
        {...viewportRest}
      >
        <ScrollAreaPrimitive.Content
          className={cn(fill && 'size-full', typeof contentClassName === 'string' && contentClassName)}
          data-slot="scroll-area-content"
          style={clampContentMinWidth ? { minWidth: 0 } : undefined}
          {...contentRest}
        >
          {children}
        </ScrollAreaPrimitive.Content>
      </ScrollAreaPrimitive.Viewport>
      <ScrollBar orientation="vertical" {...verticalScrollbarProps} />
      <ScrollBar orientation="horizontal" />
      <ScrollAreaPrimitive.Corner data-slot="scroll-area-corner" />
    </ScrollAreaPrimitive.Root>
  )
}

/**
 * One scrollbar with its thumb. `ScrollArea` renders both already; use it to place an extra one.
 */
export function ScrollBar({
  className,
  orientation = 'vertical',
  ...props
}: ScrollAreaPrimitive.Scrollbar.Props): React.ReactElement {
  return (
    <ScrollAreaPrimitive.Scrollbar
      className={cn(
        'm-1 flex opacity-0 transition-opacity delay-300 data-[orientation=horizontal]:h-1.5 data-[orientation=vertical]:w-1.5 data-[orientation=horizontal]:flex-col data-hovering:opacity-100 data-scrolling:opacity-100 data-hovering:delay-0 data-scrolling:delay-0 data-hovering:duration-100 data-scrolling:duration-100',
        className,
      )}
      data-slot="scroll-area-scrollbar"
      orientation={orientation}
      {...props}
    >
      <ScrollAreaPrimitive.Thumb
        className="relative flex-1 rounded-full bg-foreground/20"
        data-slot="scroll-area-thumb"
      />
    </ScrollAreaPrimitive.Scrollbar>
  )
}

export { ScrollAreaPrimitive }
