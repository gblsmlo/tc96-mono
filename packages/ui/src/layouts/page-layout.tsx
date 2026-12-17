import { XIcon } from 'lucide-react'
import { createContext, type ReactNode, useContext, useState } from 'react'
import { useStore } from 'zustand'
import { Alert, AlertAction, AlertDescription } from '../components/alert'
import { Button } from '../components/button'
import { createPageStore, type PageState, type PageStore } from './page-store'

export type { PageState } from './page-store'

const PageContext = createContext<PageStore | null>(null)

type PageLayoutProps = {
  title: ReactNode
  description?: ReactNode
  /** What the app shows above the title: its brand, its navigation. The layout knows no app. */
  header?: ReactNode
  /** The accessible name of the button that dismisses the notice, in the app's words. */
  dismissLabel: string
  children: ReactNode
}

/**
 * Holds one page store for the screens under it, created when it mounts. A page that chooses among the pages of
 * its states (the list, the empty page, the error page) wraps them in it, so a notice posted on one state is still
 * shown when another takes its place: "Task criada.", posted from the empty page, stays when the list replaces it.
 */
export function PageProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createPageStore)
  return <PageContext.Provider value={store}>{children}</PageContext.Provider>
}

/**
 * The frame of a screen that works on records: the app's header, the screen's title and description, the notice region
 * and the content. It provides the page store by context, so a component anywhere inside posts a notice with
 * `usePage((state) => state.notify)` and the layout shows it. Inside a `PageProvider` it uses that store;
 * alone, it creates its own when it mounts. It knows no capability and no app: each app wraps it in a layout of its
 * own that passes the header and the words.
 */
export function PageLayout({ title, description, header, dismissLabel, children }: PageLayoutProps) {
  const outer = useContext(PageContext)
  const [store] = useState(() => outer ?? createPageStore())
  return (
    <PageContext.Provider value={store}>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-6 md:p-10">
        {header}
        <section className="space-y-6">
          <header className="flex flex-col gap-1 py-2">
            <h1 className="font-semibold text-lg">{title}</h1>
            {description ? <p className="text-muted-foreground text-sm">{description}</p> : null}
          </header>
          <PageNotice dismissLabel={dismissLabel} />
          <div className="space-y-4">{children}</div>
        </section>
      </div>
    </PageContext.Provider>
  )
}

/** The notice of the page store, as a status the person may dismiss; nothing when there is none. */
export function PageNotice({ dismissLabel }: { dismissLabel: string }) {
  const notice = usePage((state) => state.notice)
  const dismiss = usePage((state) => state.dismiss)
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
 * Reads the page store of the nearest `PageLayout` through `selector`, and re-renders only when what the
 * selector returns changes. Throws outside a `PageLayout`, where there is no store to read.
 */
export function usePage<T>(selector: (state: PageState) => T): T {
  const store = useContext(PageContext)
  if (store === null) throw new Error('usePage runs only inside a PageLayout')
  return useStore(store, selector)
}
