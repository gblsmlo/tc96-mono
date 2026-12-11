import { ScrollArea } from '@tc96/ui/scroll-area'
import { cn } from '@tc96/ui/lib/cn'
import type { ReactElement, ReactNode } from 'react'

export interface PageMainProps {
  /** The page content, in the region that takes the remaining space and scrolls when it overflows. */
  children?: ReactNode
  /** Classes merged on the root. */
  className?: string
  /** Content of a `header` above the content; nothing renders when it is empty. */
  header?: ReactNode
  /** Content of a `footer` below the content; nothing renders when it is empty. */
  footer?: ReactNode
  /** Content of a panel beside the content; nothing renders when it is empty. */
  sidebar?: ReactNode
  /** The side the panel sits on. Defaults to `right`. */
  sidebarSide?: 'left' | 'right'
}

/**
 * The main region of a page inside an app shell: optional header and footer around the content, and an optional panel beside the content.
 * It renders no `main`, because the shell's inset already is the page's main landmark; with only `children` it is the bare content region.
 */
export function PageMain({
  children,
  className,
  footer,
  header,
  sidebar,
  sidebarSide = 'right',
}: Readonly<PageMainProps>): ReactElement {
  const panel = sidebar ? (
    <div className="flex min-h-0 w-72 shrink-0 flex-col" data-slot="page-main-sidebar">
      <ScrollArea className="min-h-0 flex-1">{sidebar}</ScrollArea>
    </div>
  ) : null

  return (
    <div className={cn('flex min-h-0 min-w-0 flex-1 flex-col gap-4', className)} data-slot="page-main">
      {header ? (
        <header className="shrink-0" data-slot="page-main-header">
          {header}
        </header>
      ) : null}
      <div className="flex min-h-0 flex-1 gap-4">
        {sidebarSide === 'left' ? panel : null}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col" data-slot="page-main-content">
          <ScrollArea className="min-h-0 flex-1">{children}</ScrollArea>
        </div>
        {sidebarSide === 'right' ? panel : null}
      </div>
      {footer ? (
        <footer className="shrink-0" data-slot="page-main-footer">
          {footer}
        </footer>
      ) : null}
    </div>
  )
}
