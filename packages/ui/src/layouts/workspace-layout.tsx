import { XIcon } from 'lucide-react'
import { createContext, type ReactNode, useContext, useState } from 'react'
import { useStore } from 'zustand'
import { Alert, AlertAction, AlertDescription } from '../components/alert'
import { Button } from '../components/button'
import { createWorkspaceStore, type WorkspaceState, type WorkspaceStore } from './workspace-store'

export type { WorkspaceState } from './workspace-store'

const WorkspaceContext = createContext<WorkspaceStore | null>(null)

type WorkspaceLayoutProps = {
  title: ReactNode
  description?: ReactNode
  /** What the app shows above the title: its brand, its navigation. The layout knows no app. */
  header?: ReactNode
  /** The accessible name of the button that dismisses the notice, in the app's words. */
  dismissLabel: string
  children: ReactNode
}

/**
 * Holds one workspace store for the screens under it, created when it mounts. A page that chooses among the pages of
 * its states (the list, the empty page, the error page) wraps them in it, so a notice posted on one state is still
 * shown when another takes its place: "Task criada.", posted from the empty page, stays when the list replaces it.
 */
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createWorkspaceStore)
  return <WorkspaceContext.Provider value={store}>{children}</WorkspaceContext.Provider>
}

/**
 * The frame of a screen that works on records: the app's header, the screen's title and description, the notice region
 * and the content. It provides the workspace store by context, so a component anywhere inside posts a notice with
 * `useWorkspace((state) => state.notify)` and the layout shows it. Inside a `WorkspaceProvider` it uses that store;
 * alone, it creates its own when it mounts. It knows no capability and no app: each app wraps it in a layout of its
 * own that passes the header and the words.
 */
export function WorkspaceLayout({ title, description, header, dismissLabel, children }: WorkspaceLayoutProps) {
  const outer = useContext(WorkspaceContext)
  const [store] = useState(() => outer ?? createWorkspaceStore())
  return (
    <WorkspaceContext.Provider value={store}>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-6 md:p-10">
        {header}
        <section className="space-y-6">
          <header className="flex flex-col gap-1 py-2">
            <h1 className="font-semibold text-lg">{title}</h1>
            {description ? <p className="text-muted-foreground text-sm">{description}</p> : null}
          </header>
          <WorkspaceNotice dismissLabel={dismissLabel} />
          <div className="space-y-4">{children}</div>
        </section>
      </div>
    </WorkspaceContext.Provider>
  )
}

/** The notice of the workspace store, as a status the person may dismiss; nothing when there is none. */
export function WorkspaceNotice({ dismissLabel }: { dismissLabel: string }) {
  const notice = useWorkspace((state) => state.notice)
  const dismiss = useWorkspace((state) => state.dismiss)
  if (notice === undefined) return null
  return (
    <Alert role="status" variant="success">
      <AlertDescription>{notice}</AlertDescription>
      <AlertAction>
        <Button aria-label={dismissLabel} onClick={dismiss} size="icon-sm" variant="ghost">
          <XIcon aria-hidden="true" />
        </Button>
      </AlertAction>
    </Alert>
  )
}

/**
 * Reads the workspace store of the nearest `WorkspaceLayout` through `selector`, and re-renders only when what the
 * selector returns changes. Throws outside a `WorkspaceLayout`, where there is no store to read.
 */
export function useWorkspace<T>(selector: (state: WorkspaceState) => T): T {
  const store = useContext(WorkspaceContext)
  if (store === null) throw new Error('useWorkspace runs only inside a WorkspaceLayout')
  return useStore(store, selector)
}
