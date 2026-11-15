import { describe, expect, test } from 'bun:test'
import { SignInForm, SignUpForm } from '@tc96/auth-forms'
import { isValidElement, type ReactElement, type ReactNode } from 'react'
import { authClient } from '../src/features/auth/lib/auth-client'
import { SignInPage } from '../src/features/auth/pages/sign-in-page'
import { SignUpPage } from '../src/features/auth/pages/sign-up-page'

/**
 * The elements of `type` in the tree a page returns, without rendering it: the pages are plain functions of no
 * hooks, so their element tree holds the form with the props the page gives it (the web tests run without a DOM).
 */
const elementsOf = (node: ReactNode, type: unknown): ReactElement<Record<string, unknown>>[] => {
  if (Array.isArray(node)) return node.flatMap((child) => elementsOf(child, type))
  if (!isValidElement<{ children?: ReactNode }>(node)) return []
  const own = node.type === type ? [node as ReactElement<Record<string, unknown>>] : []
  return [...own, ...elementsOf(node.props.children, type)]
}

// `onSuccess` navigates away with `redirectTo` (a `window.location.assign`): the page unloads in the same tick, so a
// success toast would never show. The failure toast stays, since the form keeps `notify` on failure (issue #76).
describe('auth pages', () => {
  test('SignInPage mounts SignInForm with the web client and without the success toast', () => {
    const [form, ...others] = elementsOf(SignInPage(), SignInForm)

    expect(form).toBeDefined()
    expect(others).toHaveLength(0)
    expect(form?.props.client).toBe(authClient)
    expect(form?.props.notifySuccess).toBe(false)
    expect(typeof form?.props.onSuccess).toBe('function')
  })

  test('SignUpPage mounts SignUpForm with the web client and without the success toast', () => {
    const [form, ...others] = elementsOf(SignUpPage(), SignUpForm)

    expect(form).toBeDefined()
    expect(others).toHaveLength(0)
    expect(form?.props.client).toBe(authClient)
    expect(form?.props.notifySuccess).toBe(false)
    expect(typeof form?.props.onSuccess).toBe('function')
  })
})
