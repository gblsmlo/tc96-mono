import { describe, expect, mock, test } from 'bun:test'
import type { AuthClientResponse } from '@tc96/auth-actions'
import { useSignInForm } from '@tc96/auth-hooks'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AuthFormsProvider } from '../src/auth-forms-provider'
import { SubmitButton } from '../src/submit-button'
import { fakeAuthClient, fakeUi } from './fake-auth-forms-ui'

/** A form with only the submit button, so the submit goes straight to the client (no field to validate). */
function Harness({ client }: { client: ReturnType<typeof fakeAuthClient> }) {
  const form = useSignInForm({ client })
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
    >
      <SubmitButton form={form} label="Entrar" />
    </form>
  )
}

describe('SubmitButton', () => {
  test('renders the label in a submit Button inside a grid, not loading at rest', () => {
    const { container } = render(
      <AuthFormsProvider ui={fakeUi()}>
        <Harness client={fakeAuthClient()} />
      </AuthFormsProvider>,
    )
    const button = screen.getByRole('button', { name: 'Entrar' })

    expect(button.getAttribute('type')).toBe('submit')
    expect(button.hasAttribute('data-loading')).toBe(false)
    expect(button.parentElement?.className).toBe('grid')
    expect(container.querySelectorAll('button')).toHaveLength(1)
  })

  test('is loading while the form submits, and stops when the submit settles', async () => {
    const user = userEvent.setup()
    const client = fakeAuthClient()
    let settle: (response: AuthClientResponse) => void = () => {}
    client.signIn.email.mockImplementation(mock(() => new Promise<AuthClientResponse>((resolve) => (settle = resolve))))
    render(
      <AuthFormsProvider ui={fakeUi()}>
        <Harness client={client} />
      </AuthFormsProvider>,
    )
    const button = screen.getByRole('button', { name: 'Entrar' })

    await user.click(button)
    await waitFor(() => expect(button.hasAttribute('data-loading')).toBe(true))
    expect(button.getAttribute('type')).toBe('submit')
    expect(client.signIn.email).toHaveBeenCalledTimes(1)

    settle({ error: null })
    await waitFor(() => expect(button.hasAttribute('data-loading')).toBe(false))
  })
})
