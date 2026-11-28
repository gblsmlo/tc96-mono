import { describe, expect, test } from 'bun:test'
import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { useWorkspace, WorkspaceLayout, WorkspaceProvider } from '../src/layouts/workspace-layout'

// The web's workspace layout, rendered: the shared WorkspaceLayout of @tc96/ui with the web's brand and words, and the
// store it provides by context. @tc96/ui renders no DOM in its own tests, so its layout's interaction is proved here,
// where an app renders it; the store alone is tested in packages/ui/test/workspace-store.test.ts.

function PostNotice({ message }: { message: string }) {
  const notify = useWorkspace((state) => state.notify)
  return (
    <button onClick={() => notify(message)} type="button">
      post {message}
    </button>
  )
}

describe('WorkspaceLayout', () => {
  test("shows the web's brand above the title, linking to the tasks", () => {
    render(<WorkspaceLayout title="Tasks">conteúdo</WorkspaceLayout>)
    expect(screen.getByRole('link', { name: 'tc96' }).getAttribute('href')).toBe('/tasks')
  })

  test('shows the title, and the notice a component inside posts, until the person dismisses it', () => {
    render(
      <WorkspaceLayout title="Tasks">
        <PostNotice message="Task criada." />
      </WorkspaceLayout>,
    )
    expect(screen.getByRole('heading', { name: 'Tasks' })).toBeDefined()
    expect(screen.queryByRole('status')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'post Task criada.' }))
    expect(screen.getByRole('status').textContent).toContain('Task criada.')

    fireEvent.click(screen.getByRole('button', { name: 'Fechar aviso' }))
    expect(screen.queryByRole('status')).toBeNull()
  })

  test('two layouts never share a notice: each mounted layout owns its store', () => {
    render(
      <>
        <WorkspaceLayout title="Primeiro">
          <PostNotice message="no primeiro" />
        </WorkspaceLayout>
        <WorkspaceLayout title="Segundo">
          <PostNotice message="no segundo" />
        </WorkspaceLayout>
      </>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'post no primeiro' }))
    expect(screen.getAllByRole('status').map((notice) => notice.textContent)).toEqual(['no primeiro'])
  })

  test('under a WorkspaceProvider, the notice outlives the layout that posted it, when another takes its place', () => {
    function States() {
      const [state, setState] = useState<'empty' | 'list'>('empty')
      const notify = useWorkspace((store) => store.notify)
      const create = () => {
        notify('Task criada.')
        setState('list')
      }
      return state === 'empty' ? (
        <WorkspaceLayout title="Vazia">
          <button onClick={create} type="button">
            criar
          </button>
        </WorkspaceLayout>
      ) : (
        <WorkspaceLayout title="Lista">lista</WorkspaceLayout>
      )
    }
    render(
      <WorkspaceProvider>
        <States />
      </WorkspaceProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'criar' }))
    expect(screen.getByRole('heading', { name: 'Lista' })).toBeDefined()
    expect(screen.getByRole('status').textContent).toContain('Task criada.')
  })

  test('useWorkspace throws outside a WorkspaceLayout, where there is no store', () => {
    expect(() => render(<PostNotice message="perdido" />)).toThrow('useWorkspace runs only inside a WorkspaceLayout')
  })
})
