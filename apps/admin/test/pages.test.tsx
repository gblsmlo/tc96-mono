import { describe, expect, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRootRoute, createRouter, RouterContextProvider } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { SessionErrorPage } from '../src/features/auth/pages/session-error-page'
import { DocumentsPage } from '../src/features/documents/pages/documents-page'
import { TaskErrorPage } from '../src/features/tasks/pages/task-error-page'
import { TaskSinglePage } from '../src/features/tasks/pages/task-single-page'
import { TasksPage } from '../src/features/tasks/pages/tasks-page'
import { UserSinglePage } from '../src/features/users/pages/user-single-page'
import { UsersPage } from '../src/features/users/pages/users-page'

// The admin's pages, one test per state, rendered to HTML (the admin has no DOM preload) inside a bare router, since
// their links and their retry need one, and a query client, since the tasks forms and retry use one. Each page wraps
// the workspace layout, so each state has its title.

const inRouter = (page: ReactNode) => {
  const router = createRouter({ routeTree: createRootRoute(), history: createMemoryHistory() })
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <RouterContextProvider router={router}>{page}</RouterContextProvider>
    </QueryClientProvider>,
  )
}

const task = (id: number, title: string, completed = false) => ({
  id,
  title,
  completed,
  createdAt: new Date(0),
  updatedAt: new Date(0),
})
const user = (id: number, name: string) => ({
  id,
  name,
  email: `${name.toLowerCase()}@example.com`,
  emailVerified: false,
  image: null,
  createdAt: new Date(0),
  updatedAt: new Date(0),
})
const forbidden = (reason: 'no-organization' | 'missing-permission') => ({ forbidden: true as const, reason })
const page = <T,>(items: T[]) => ({ items, total: items.length, hasMore: false })

describe('TasksPage', () => {
  // The block's rows are virtualized, so a server render draws its frame and its pager, never a row.
  test('shows the tasks block under the title and the Nova task button, in pt-BR, with its pager', () => {
    const html = inRouter(
      <TasksPage
        search={{ limit: 20, offset: 0 }}
        result={page([task(1, 'Escrever a spec'), task(2, 'Revisar o PR', true)])}
      />,
    )
    expect(html).toContain('>Tasks</span></h1>')
    expect(html).toMatch(/<button[^>]*>.*Nova task<\/button>/)
    expect(html).toContain('data-block="tasks"')
    expect(html).toContain('aria-label="Todas as tasks"')
    expect(html).toContain('1–2 de 2')
    expect(html).not.toContain('All tasks')
  })

  test("shows the block's empty state when the organization has no task, with the Nova task button", () => {
    const html = inRouter(<TasksPage search={{ limit: 20, offset: 0 }} result={page([])} />)
    expect(html).toContain('data-block="tasks"')
    expect(html).toContain('Nenhuma task ainda.')
    expect(html).toMatch(/<button[^>]*>.*Nova task<\/button>/)
  })

  test('is the error page on a 403, with the reason and the check-again button for no organization', () => {
    const html = inRouter(<TasksPage search={{ limit: 20, offset: 0 }} result={forbidden('no-organization')} />)
    expect(html).toContain('>Sem permissão</span></h1>')
    expect(html).toContain('Você não tem permissão para ver as tasks desta organização.')
    expect(html).toContain('Verificar de novo')
  })
})

describe('TaskSinglePage', () => {
  test('shows the task with its title as the screen title', () => {
    const html = inRouter(<TaskSinglePage result={task(1, 'Escrever a spec')} />)
    expect(html).toContain('>Escrever a spec</span></h1>')
    expect(html).toContain('data-testid="task"')
    expect(html).toContain('Em aberto')
  })

  test('is the error page with the way back when the task is not of the organization', () => {
    const html = inRouter(<TaskSinglePage result={null} />)
    expect(html).toContain('data-testid="task-error"')
    expect(html).toContain('Esta task não existe ou não pertence à sua organização.')
    expect(html).toContain('Voltar para as tasks')
  })
})

describe('TaskErrorPage', () => {
  test('a failure of the api offers to try again', () => {
    const html = inRouter(<TaskErrorPage failure="failed" />)
    expect(html).toContain('Não foi possível carregar as tasks.')
    expect(html).toContain('Tentar de novo')
  })
})

describe('DocumentsPage', () => {
  test('is the documents block under its title, in pt-BR', () => {
    const html = inRouter(<DocumentsPage />)
    expect(html).toContain('>Documentos</span></h1>')
    expect(html).toContain('data-block="documents"')
    expect(html).toContain('>Exibição<')
  })
})

describe('UsersPage', () => {
  test('lists the members under the title', () => {
    const html = inRouter(
      <UsersPage search={{ limit: 20, offset: 0 }} result={page([user(1, 'Grace'), user(2, 'Ada')])} />,
    )
    expect(html).toContain('>Usuários</span></h1>')
    expect(html).toContain('2 usuários')
    expect(html).toContain('href="/users/2"')
  })

  test('is the error page on a 403 for a role without the user grant, with no check-again button', () => {
    const html = inRouter(<UsersPage search={{ limit: 20, offset: 0 }} result={forbidden('missing-permission')} />)
    expect(html).toContain('>Sem permissão</span></h1>')
    expect(html).toContain('O seu papel na organização ativa não permite gerenciar usuários.')
    expect(html).not.toContain('Verificar de novo')
  })
})

describe('UserSinglePage', () => {
  test('shows the edit form under its title', () => {
    const html = inRouter(<UserSinglePage result={user(2, 'Ada')} />)
    expect(html).toContain('>Editar usuário</span></h1>')
    expect(html).toContain('data-testid="user-edit-form"')
  })

  test('is the error page with the way back when the user is not a member', () => {
    const html = inRouter(<UserSinglePage result={null} />)
    expect(html).toContain('Usuário não encontrado.')
    expect(html).toContain('Voltar para a lista')
  })
})

describe('SessionErrorPage', () => {
  test('a failure to read the session alerts and offers to try again, inside the workspace layout', () => {
    const html = inRouter(<SessionErrorPage reset={() => {}} />)
    expect(html).toContain('>Sessão</span></h1>')
    expect(html).toContain('role="alert"')
    expect(html).toContain('Não foi possível verificar a sessão.')
    expect(html).toContain('Tentar de novo')
  })
})
