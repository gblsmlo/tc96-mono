import { describe, expect, test } from 'bun:test'
import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { usePage, PageLayout, PageProvider } from '../src/layouts/page-layout'

// The web's page layout, rendered: the shared PageLayout of @tc96/ui with the web's brand and words, and the
// store it provides by context. @tc96/ui renders no DOM in its own tests, so its layout's interaction is proved here,
// where an app renders it; the store alone is tested in packages/ui/test/page-store.test.ts.

function PostNotice({ message }: { message: string }) {
  const notify = usePage((state) => state.notify)
  return (
    <button onClick={() => notify(message)} type="button">
      post {message}
    </button>
  )
}

describe('PageLayout', () => {
  test("shows the web's brand above the title, linking to the tasks", () => {
    render(<PageLayout title="Tasks">conteúdo</PageLayout>)
    expect(screen.getByRole('link', { name: 'tc96' }).getAttribute('href')).toBe('/tasks')
  })

  test('shows the title, and the notice a component inside posts, until the person dismisses it', () => {
    render(
      <PageLayout title="Tasks">
        <PostNotice message="Task criada." />
      </PageLayout>,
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
        <PageLayout title="Primeiro">
          <PostNotice message="no primeiro" />
        </PageLayout>
        <PageLayout title="Segundo">
          <PostNotice message="no segundo" />
        </PageLayout>
      </>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'post no primeiro' }))
    expect(screen.getAllByRole('status').map((notice) => notice.textContent)).toEqual(['no primeiro'])
  })

  test('under a PageProvider, the notice outlives the layout that posted it, when another takes its place', () => {
    function States() {
      const [state, setState] = useState<'empty' | 'list'>('empty')
      const notify = usePage((store) => store.notify)
      const create = () => {
        notify('Task criada.')
        setState('list')
      }
      return state === 'empty' ? (
        <PageLayout title="Vazia">
          <button onClick={create} type="button">
            criar
          </button>
        </PageLayout>
      ) : (
        <PageLayout title="Lista">lista</PageLayout>
      )
    }
    render(
      <PageProvider>
        <States />
      </PageProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'criar' }))
    expect(screen.getByRole('heading', { name: 'Lista' })).toBeDefined()
    expect(screen.getByRole('status').textContent).toContain('Task criada.')
  })

  test('usePage throws outside a PageLayout, where there is no store', () => {
    expect(() => render(<PostNotice message="perdido" />)).toThrow('usePage runs only inside a PageLayout')
  })
})
