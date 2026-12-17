import { PageNotice, PageProvider } from '@tc96/ui/layouts/page-layout'
import { PageMain } from '@tc96/ui/patterns'
import { Stack } from '@tc96/ui/stack'
import { Text } from '@tc96/ui/text'
import type { ReactNode } from 'react'
import { vocabulary } from '../config/vocabulary'

export { usePage, PageProvider } from '@tc96/ui/layouts/page-layout'

type PageLayoutProps = {
  title: ReactNode
  description?: string
  actions?: ReactNode
  children: ReactNode
}

/**
 * The frame of one admin screen inside `AdminShell`: the `PageMain` of `@tc96/ui`, whose header holds the screen's
 * title, its description and its actions (the "Nova task" button), and whose content scrolls under it, with the
 * page notice above the content. It holds a page store of its own, so a component inside posts a notice with
 * `usePage((state) => state.notify)`.
 */
export function PageLayout({ title, description, actions, children }: PageLayoutProps) {
  return (
    <PageProvider>
      <PageMain
        header={
          <Stack align="center" direction="row" justify="between">
            <Stack gap="1">
              <h1>
                <Text size="lg" weight="semibold">
                  {title}
                </Text>
              </h1>
              {description ? (
                <Text foreground="muted" size="sm">
                  {description}
                </Text>
              ) : null}
            </Stack>
            {actions}
          </Stack>
        }
      >
        <Stack gap="4">
          <PageNotice dismissLabel={vocabulary.shell.dismiss} />
          {children}
        </Stack>
      </PageMain>
    </PageProvider>
  )
}
