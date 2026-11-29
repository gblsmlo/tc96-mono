import { describe, expect, test } from 'bun:test'
import { createWorkspaceStore } from '../src/layouts/workspace-store'

// The store the WorkspaceLayout provides, on its own: this package renders no DOM in its tests (it declares no browser
// entry), so the layout's interaction is proved where an app renders it, in apps/web/test/workspace-layout.test.tsx.

describe('createWorkspaceStore', () => {
  test('starts with no notice, sets one and dismisses it', () => {
    const store = createWorkspaceStore()
    expect(store.getState().notice).toBeUndefined()
    store.getState().notify('Task criada.')
    expect(store.getState().notice).toBe('Task criada.')
    store.getState().dismiss()
    expect(store.getState().notice).toBeUndefined()
  })

  test('each call is a new store: two layouts never share a notice', () => {
    const first = createWorkspaceStore()
    const second = createWorkspaceStore()
    first.getState().notify('no primeiro')
    expect(second.getState().notice).toBeUndefined()
  })
})
