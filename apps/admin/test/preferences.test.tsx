import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { runInNewContext } from 'node:vm'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { PreferencesPage } from '../src/features/preferences'
import {
  applyInterfacePreferences,
  DEFAULT_INTERFACE_PREFERENCES,
  getInterfacePreferences,
  INTERFACE_PREFERENCES_INIT_SCRIPT,
  INTERFACE_PREFERENCES_STORAGE_KEY,
  type InterfacePreferences,
  parseInterfacePreferences,
  refreshInterfacePreferencesFromStorage,
  setInterfacePreferences,
} from '../src/features/preferences/interface-preferences'

// A stand-in for <html>, so the init script (which runs in its own context) and `applyInterfacePreferences` can be
// compared without touching the shared DOM.
function fakeRoot() {
  const classes = new Set<string>()
  return {
    classList: { toggle: (name: string, force: boolean) => (force ? classes.add(name) : classes.delete(name)) },
    dataset: {} as Record<string, string>,
    style: {} as { colorScheme?: string },
    hasClass: (name: string) => classes.has(name),
  }
}
type FakeRoot = ReturnType<typeof fakeRoot>

const htmlState = (element: FakeRoot) => ({
  dark: element.hasClass('dark'),
  colorScheme: element.style.colorScheme,
  fontSize: element.dataset.fontSize,
  underlineLinks: element.dataset.underlineLinks,
})

let systemDark = false
const matchMedia = () => ({ matches: systemDark })

const applied = (preferences: InterfacePreferences) => {
  const element = fakeRoot()
  const original = window.matchMedia
  window.matchMedia = matchMedia as unknown as typeof window.matchMedia
  try {
    applyInterfacePreferences(element as unknown as HTMLElement, preferences)
  } finally {
    window.matchMedia = original
  }
  return htmlState(element)
}

const runInitScript = (stored: string | null) => {
  const element = fakeRoot()
  runInNewContext(INTERFACE_PREFERENCES_INIT_SCRIPT, {
    document: { documentElement: element },
    localStorage: { getItem: () => stored },
    matchMedia,
  })
  return htmlState(element)
}

const html = document.documentElement
const resetHtml = () => {
  html.classList.remove('dark')
  html.style.colorScheme = ''
  delete html.dataset.fontSize
  delete html.dataset.underlineLinks
}

beforeEach(() => {
  systemDark = false
  window.localStorage.clear()
  resetHtml()
  refreshInterfacePreferencesFromStorage()
  resetHtml()
})

afterEach(() => {
  cleanup()
  window.localStorage.clear()
  resetHtml()
})

describe('parseInterfacePreferences (C130)', () => {
  test('no stored value answers the defaults: system, default, off', () => {
    expect(parseInterfacePreferences(null)).toEqual({ theme: 'system', fontSize: 'default', underlineLinks: false })
  })

  test('an unknown value resets only its own preference', () => {
    expect(parseInterfacePreferences('{"theme":"neon","fontSize":"large"}')).toEqual({
      theme: 'system',
      fontSize: 'large',
      underlineLinks: false,
    })
  })

  test('invalid JSON answers all defaults', () => {
    expect(parseInterfacePreferences('{tema:')).toEqual(DEFAULT_INTERFACE_PREFERENCES)
    expect(parseInterfacePreferences('null')).toEqual(DEFAULT_INTERFACE_PREFERENCES)
  })

  test('a stored display-name preference is ignored: there is none', () => {
    const parsed = parseInterfacePreferences('{"displayNames":"username","theme":"dark"}')
    expect(parsed).toEqual({ theme: 'dark', fontSize: 'default', underlineLinks: false })
  })

  test('blocked storage keeps the value applied for the session', () => {
    // Storage as a browser in restricted private mode answers it: reads are empty, writes throw.
    const real = Object.getOwnPropertyDescriptor(window, 'localStorage')
    const blocked = {
      getItem: () => null,
      setItem: () => {
        throw new Error('blocked')
      },
    }
    Object.defineProperty(window, 'localStorage', { configurable: true, value: blocked })
    try {
      setInterfacePreferences({ theme: 'dark', underlineLinks: true })
    } finally {
      if (real) Object.defineProperty(window, 'localStorage', real)
    }
    expect(window.localStorage.getItem(INTERFACE_PREFERENCES_STORAGE_KEY)).toBeNull()
    expect(getInterfacePreferences()).toEqual({ theme: 'dark', fontSize: 'default', underlineLinks: true })
    expect(html.classList.contains('dark')).toBe(true)
    expect(html.dataset.underlineLinks).toBe('true')
  })
})

describe('the init script stays in parity with applyInterfacePreferences', () => {
  const stored = [
    null,
    '{}',
    '{tema:',
    '{"theme":"light"}',
    '{"theme":"dark","fontSize":"large"}',
    '{"theme":"light","fontSize":"small","underlineLinks":true}',
    '{"theme":"neon","fontSize":"huge","underlineLinks":"yes"}',
  ]
  for (const systemIsDark of [false, true]) {
    for (const raw of stored) {
      test(`${raw}, system dark ${systemIsDark}`, () => {
        systemDark = systemIsDark
        expect(runInitScript(raw)).toEqual(applied(parseInterfacePreferences(raw)))
      })
    }
  }
})

describe('PreferencesPage (C129)', () => {
  test('fresh storage shows system, default and off, and sets nothing on <html>', () => {
    render(<PreferencesPage />)
    expect(screen.getByRole('radio', { name: 'Sistema' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('radio', { name: 'Padrão' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('switch', { name: 'Sublinhar links' }).getAttribute('aria-checked')).toBe('false')
    expect(html.classList.contains('dark')).toBe(false)
    expect(html.dataset.fontSize).toBeUndefined()
    expect(html.dataset.underlineLinks).toBeUndefined()
  })

  test('choosing dark, large and underline applies at once, persists, and a reload restores them', () => {
    render(<PreferencesPage />)

    fireEvent.click(screen.getByRole('radio', { name: 'Escuro' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Grande' }))
    fireEvent.click(screen.getByRole('switch', { name: 'Sublinhar links' }))

    expect(html.classList.contains('dark')).toBe(true)
    expect(html.dataset.fontSize).toBe('large')
    expect(html.dataset.underlineLinks).toBe('true')
    expect(JSON.parse(window.localStorage.getItem(INTERFACE_PREFERENCES_STORAGE_KEY) ?? '{}')).toEqual({
      theme: 'dark',
      fontSize: 'large',
      underlineLinks: true,
    })

    // A reload: <html> starts clean and the stored value is read again, by the page or by the init script.
    resetHtml()
    act(() => refreshInterfacePreferencesFromStorage())
    expect(html.classList.contains('dark')).toBe(true)
    expect(html.dataset.fontSize).toBe('large')
    expect(html.dataset.underlineLinks).toBe('true')
    expect(screen.getByRole('radio', { name: 'Escuro' }).getAttribute('aria-checked')).toBe('true')

    resetHtml()
    const raw = window.localStorage.getItem(INTERFACE_PREFERENCES_STORAGE_KEY)
    expect(runInitScript(raw)).toEqual({
      dark: true,
      colorScheme: 'dark',
      fontSize: 'large',
      underlineLinks: 'true',
    })
  })

  test('has no display-name preference', () => {
    render(<PreferencesPage />)
    expect(screen.queryByText(/nomes de exibição/i)).toBeNull()
  })
})
