import { describe, expect, test } from 'bun:test'
import { createPageStore } from '../src/layouts/page-store'

// The store the PageLayout provides, on its own: this package renders no DOM in its tests (it declares no browser
// entry), so the layout's interaction is proved where an app renders it, in apps/web/test/page-layout.test.tsx.

describe('createPageStore', () => {
  test('starts with no notice, sets one and dismisses it', () => {
    const store = createPageStore()
    expect(store.getState().notice).toBeUndefined()
    store.getState().notify('Task criada.')
    expect(store.getState().notice).toBe('Task criada.')
    store.getState().dismiss()
    expect(store.getState().notice).toBeUndefined()
  })

  test('each call is a new store: two layouts never share a notice', () => {
    const first = createPageStore()
    const second = createPageStore()
    first.getState().notify('no primeiro')
    expect(second.getState().notice).toBeUndefined()
  })
})
