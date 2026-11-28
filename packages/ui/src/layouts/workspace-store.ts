import { createStore } from 'zustand'

/**
 * What a `WorkspaceLayout` shares with everything inside it: the notice the layout shows above the content (a record
 * was created, a record was done), and the two ways to change it.
 */
export type WorkspaceState = {
  notice: string | undefined
  notify: (message: string) => void
  dismiss: () => void
}

/**
 * A new workspace store, created by each mounted `WorkspaceLayout` and handed down by context. One store per layout,
 * never a module-level singleton: two islands of the same page, two screens of an app, or two tests never share a
 * notice.
 */
export const createWorkspaceStore = () =>
  createStore<WorkspaceState>()((set) => ({
    notice: undefined,
    notify: (notice) => set({ notice }),
    dismiss: () => set({ notice: undefined }),
  }))

export type WorkspaceStore = ReturnType<typeof createWorkspaceStore>
