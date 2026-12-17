import { PageLayout as SharedPageLayout } from '@tc96/ui/layouts/page-layout'
import type { ReactNode } from 'react'
import { ROUTES } from '../config/constants'
import { vocabulary } from '../config/vocabulary'

export { usePage, PageProvider } from '@tc96/ui/layouts/page-layout'

type PageLayoutProps = {
  title: string
  description?: string
  children: ReactNode
}

/**
 * The frame of the web's signed-in screens: the shared `PageLayout` of `@tc96/ui`, with the web's brand above the
 * title and the web's words. It provides the page store by context, so a component inside posts a notice with
 * `usePage((state) => state.notify)`. A page wraps its content in it; the Astro document around it is
 * `app-layout.astro`.
 */
export function PageLayout({ title, description, children }: PageLayoutProps) {
  return (
    <div className="min-h-svh">
      <SharedPageLayout
        description={description}
        dismissLabel={vocabulary.page.dismiss}
        header={
          <a className="font-semibold text-muted-foreground text-xs uppercase tracking-[0.35em]" href={ROUTES.tasks}>
            {vocabulary.page.brand}
          </a>
        }
        title={title}
      >
        {children}
      </SharedPageLayout>
    </div>
  )
}
