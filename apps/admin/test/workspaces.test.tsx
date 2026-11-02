import { afterEach, describe, expect, mock, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { WorkspaceResponse } from '@tc96/workspaces/contract'
import type { CreateWorkspaceInput } from '@tc96/workspaces/contract/query'
import { ApiProblemError, type Problem } from '../src/features/core'
import { NoAccessPage, OnboardingForm, OnboardingPage } from '../src/features/workspaces'

afterEach(cleanup)

const problem = (status: number, extra: Partial<Problem> = {}): Problem => ({
  type: 'about:blank',
  title: 'English title',
  status,
  ...extra,
})

const created = (slug: string): WorkspaceResponse => ({ id: 1, name: 'Ação Rápida', slug })

function withClient(node: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  return <QueryClientProvider client={client}>{node}</QueryClientProvider>
}

function renderForm(create: (input: CreateWorkspaceInput) => Promise<WorkspaceResponse>) {
  const onCreated = mock((_workspace: WorkspaceResponse) => {})
  render(withClient(<OnboardingForm create={create} onCreated={onCreated} />))
  return { onCreated }
}

const nameInput = () => screen.getByLabelText('Nome do workspace') as HTMLInputElement
const slugInput = () => screen.getByLabelText('Endereço') as HTMLInputElement
const type = (input: HTMLInputElement, value: string) => fireEvent.input(input, { target: { value } })
const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Criar workspace' }))

describe('slug suggestion (C125)', () => {
  test('typing Ação Rápida fills acao-rapida, and stops once the user edits the slug', () => {
    renderForm(async () => created('acao-rapida'))

    type(nameInput(), 'Ação Rápida')
    expect(slugInput().value).toBe('acao-rapida')

    type(slugInput(), 'minha-empresa')
    type(nameInput(), 'Ação Rápida Ltda')
    expect(slugInput().value).toBe('minha-empresa')
  })
})

describe('create (C126)', () => {
  test('a valid submit sends the trimmed input and goes to /<slug>', async () => {
    const create = mock(async (input: CreateWorkspaceInput) => created(input.slug))
    const root = createRootRoute()
    const onboarding = createRoute({
      getParentRoute: () => root,
      path: '/onboarding',
      component: () => <OnboardingPage create={create} />,
    })
    const home = createRoute({
      getParentRoute: () => root,
      path: '/$slug',
      component: () => <p>Início do workspace</p>,
    })
    const router = createRouter({
      routeTree: root.addChildren([onboarding, home]),
      history: createMemoryHistory({ initialEntries: ['/onboarding'] }),
    })
    render(withClient(<RouterProvider router={router} />))

    type(await screen.findByLabelText('Nome do workspace'), '  Ação Rápida  ')
    submit()

    expect(await screen.findByText('Início do workspace')).toBeTruthy()
    expect(router.state.location.pathname).toBe('/acao-rapida')
    expect(create).toHaveBeenCalledTimes(1)
    expect(create.mock.calls[0]?.[0]).toEqual({ name: 'Ação Rápida', slug: 'acao-rapida' })
  })

  test('a 1-character name shows a pt-BR error and sends nothing', async () => {
    const create = mock(async (input: CreateWorkspaceInput) => created(input.slug))
    const { onCreated } = renderForm(create)

    type(nameInput(), 'A')
    type(slugInput(), 'ab')
    submit()

    expect(await screen.findByText('O nome precisa ter ao menos 2 caracteres.')).toBeTruthy()
    expect(create).not.toHaveBeenCalled()
    expect(onCreated).not.toHaveBeenCalled()
  })
})

describe('slug problems (C127)', () => {
  test.each([
    [
      'a 409 slug-taken',
      problem(409, { type: 'urn:tc96:problem:slug-taken', errors: [{ path: ['slug'], message: 'taken' }] }),
      'Esse endereço já está em uso. Escolha outro.',
    ],
    [
      'a 422 on slug',
      problem(422, { errors: [{ path: ['slug'], message: 'reserved' }] }),
      'Esse endereço não pode ser usado. Escolha outro.',
    ],
  ])('%s shows a pt-BR message on the slug field', async (_label, answer, message) => {
    const { onCreated } = renderForm(async () => {
      throw new ApiProblemError(answer)
    })

    type(nameInput(), 'Acme')
    submit()

    const text = await screen.findByText(message)
    expect(screen.queryByText('English title')).toBeNull()
    expect(slugInput().getAttribute('aria-invalid')).toBe('true')
    expect(nameInput().getAttribute('aria-invalid')).not.toBe('true')
    expect(text.closest('[data-slot="field"]')?.contains(slugInput())).toBe(true)
    expect(onCreated).not.toHaveBeenCalled()
  })

  test('a reserved slug is refused in the browser, in pt-BR, before any request', async () => {
    const create = mock(async (input: CreateWorkspaceInput) => created(input.slug))
    renderForm(create)

    type(nameInput(), 'Acme')
    type(slugInput(), 'admin')
    submit()

    expect(await screen.findByText('Esse endereço é reservado. Escolha outro.')).toBeTruthy()
    expect(create).not.toHaveBeenCalled()
  })

  test('a failure that names no field shows a form message, not the api title', async () => {
    renderForm(async () => {
      throw new ApiProblemError(problem(500))
    })

    type(nameInput(), 'Acme')
    submit()

    expect(await screen.findByText('Não foi possível concluir agora. Tente novamente.')).toBeTruthy()
    expect(screen.queryByText('English title')).toBeNull()
    await waitFor(() => expect(slugInput().getAttribute('aria-invalid')).not.toBe('true'))
  })
})

describe('NoAccessPage (C132)', () => {
  test('shows the pt-BR message and a logout action, and no workspace data', async () => {
    const left: string[] = []
    const logout = mock(async () => ({ redirectTo: 'http://web.test/login' }))
    const { container } = render(withClient(<NoAccessPage logout={logout} navigate={(url) => left.push(url)} />))

    expect(screen.getByText('Você não tem acesso')).toBeTruthy()
    expect(screen.getByText(/Peça acesso a quem administra o workspace/)).toBeTruthy()
    expect(container.querySelector('[data-kind="permission"]')).not.toBeNull()
    expect(screen.queryByRole('link')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Sair' }))
    await waitFor(() => expect(left).toEqual(['http://web.test/login']))
  })
})
