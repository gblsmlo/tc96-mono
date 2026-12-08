import { WorkspaceNotice, WorkspaceProvider } from '@tc96/ui/layouts/workspace-layout'
import { PageMain } from '@tc96/ui/patterns'
import { Stack } from '@tc96/ui/stack'
import { Text } from '@tc96/ui/text'
import type { ReactNode } from 'react'
import { vocabulary } from '../config/vocabulary'

export { useWorkspace, WorkspaceProvider } from '@tc96/ui/layouts/workspace-layout'

type WorkspaceLayoutProps = {
  title: ReactNode
  description?: string
  actions?: ReactNode
  children: ReactNode
}

/**
 * The frame of one admin screen inside `AdminShell`: the `PageMain` of `@tc96/ui`, whose header holds the screen's
 * title, its description and its actions (the "Nova task" button), and whose content scrolls under it, with the
 * workspace notice above the content. It holds a workspace store of its own, so a component inside posts a notice with
 * `useWorkspace((state) => state.notify)`.
 */
export function WorkspaceLayout({ title, description, actions, children }: WorkspaceLayoutProps) {
  return (
    <WorkspaceProvider>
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
          <WorkspaceNotice dismissLabel={vocabulary.shell.dismiss} />
          {children}
        </Stack>
      </PageMain>
    </WorkspaceProvider>
  )
}
