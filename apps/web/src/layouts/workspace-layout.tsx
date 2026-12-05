import { WorkspaceLayout as SharedWorkspaceLayout } from '@tc96/ui/layouts/workspace-layout'
import type { ReactNode } from 'react'
import { ROUTES } from '../config/constants'
import { vocabulary } from '../config/vocabulary'

export { useWorkspace, WorkspaceProvider } from '@tc96/ui/layouts/workspace-layout'

type WorkspaceLayoutProps = {
  title: string
  description?: string
  children: ReactNode
}

/**
 * The frame of the web's signed-in screens: the shared `WorkspaceLayout` of `@tc96/ui`, with the web's brand above the
 * title and the web's words. It provides the workspace store by context, so a component inside posts a notice with
 * `useWorkspace((state) => state.notify)`. A page wraps its content in it; the Astro document around it is
 * `app-layout.astro`.
 */
export function WorkspaceLayout({ title, description, children }: WorkspaceLayoutProps) {
  return (
    <div className="min-h-svh">
      <SharedWorkspaceLayout
        description={description}
        dismissLabel={vocabulary.workspace.dismiss}
        header={
          <a className="font-semibold text-muted-foreground text-xs uppercase tracking-[0.35em]" href={ROUTES.tasks}>
            {vocabulary.workspace.brand}
          </a>
        }
        title={title}
      >
        {children}
      </SharedWorkspaceLayout>
    </div>
  )
}
