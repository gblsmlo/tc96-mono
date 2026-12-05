import { WorkspaceLayout as SharedWorkspaceLayout } from '@tc96/ui/layouts/workspace-layout'
import type { ReactNode } from 'react'
import { vocabulary } from '../config/vocabulary'

export { useWorkspace, WorkspaceProvider } from '@tc96/ui/layouts/workspace-layout'

type WorkspaceLayoutProps = {
  title: ReactNode
  description?: string
  children: ReactNode
}

/**
 * The frame of one admin screen: the shared `WorkspaceLayout` of `@tc96/ui`, with the admin's words and no header of
 * its own, since `AdminShell` already draws the brand and the sections above it. It provides the workspace store by
 * context, so a component inside posts a notice with `useWorkspace((state) => state.notify)`. Every page wraps its
 * content in it.
 */
export function WorkspaceLayout({ title, description, children }: WorkspaceLayoutProps) {
  return (
    <SharedWorkspaceLayout description={description} dismissLabel={vocabulary.shell.dismiss} title={title}>
      {children}
    </SharedWorkspaceLayout>
  )
}
