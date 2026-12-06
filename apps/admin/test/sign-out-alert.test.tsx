import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { SignOutAlert } from '../src/features/auth/components/sign-out-alert'

// Rendered to HTML (the admin has no DOM preload).

describe('SignOutAlert', () => {
  test('says nothing while the sign-out is idle or pending', () => {
    expect(renderToStaticMarkup(<SignOutAlert state="idle" />)).toBe('')
    expect(renderToStaticMarkup(<SignOutAlert state="pending" />)).toBe('')
  })

  test('alerts that the sign-out failed', () => {
    expect(renderToStaticMarkup(<SignOutAlert state="failed" />)).toBe(
      '<span role="alert">Não foi possível sair. Tente de novo.</span>',
    )
  })
})
