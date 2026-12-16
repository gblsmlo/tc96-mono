import { afterEach, beforeEach, describe, expect, type Mock, mock, spyOn, test } from 'bun:test'
import { act, fireEvent, render, screen } from '@testing-library/react'

type Answer = { data?: unknown; error?: { code?: string; message?: string; status?: number } | null }

const authClient = { signOut: mock(async (): Promise<Answer> => ({ data: { success: true }, error: null })) }

mock.module('../src/features/auth/lib/auth-client', () => ({ authClient }))
const { SignOutButton } = await import('../src/features/auth')

let assign: Mock<(url: string | URL) => void>

beforeEach(() => {
  ;(window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL('http://web.test:3000/tasks')
  authClient.signOut.mockClear()
  assign = spyOn(window.location, 'assign').mockImplementation(() => {})
})

afterEach(() => {
  assign.mockRestore()
})

const pressSair = async () => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Sair' }))
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

describe('SignOutButton', () => {
  test('"Sair" ends the session on the api, then opens the sign-in', async () => {
    render(<SignOutButton />)
    await pressSair()

    expect(authClient.signOut).toHaveBeenCalledTimes(1)
    expect(assign.mock.calls).toEqual([['/sign-in']])
  })

  test('a sign-out the api refuses stays on the page and says so', async () => {
    authClient.signOut.mockImplementationOnce(async () => ({ error: { status: 500, message: 'boom' } }))
    render(<SignOutButton />)
    await pressSair()

    expect(assign).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).not.toBe('')
    expect(screen.getByRole('button', { name: 'Sair' })).toBeTruthy()
  })
})
