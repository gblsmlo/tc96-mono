import { z } from 'zod'

export const FONT_SIZES = ['small', 'default', 'large'] as const
export const INTERFACE_THEMES = ['system', 'light', 'dark'] as const

/** Per device: nothing here leaves the browser (AC-44). */
export const INTERFACE_PREFERENCES_STORAGE_KEY = '@tc96:preferences'

export type FontSize = (typeof FONT_SIZES)[number]
export type InterfaceTheme = (typeof INTERFACE_THEMES)[number]

export interface InterfacePreferences {
  theme: InterfaceTheme
  fontSize: FontSize
  underlineLinks: boolean
}

export const DEFAULT_INTERFACE_PREFERENCES: InterfacePreferences = {
  theme: 'system',
  fontSize: 'default',
  underlineLinks: false,
}

// `.catch` resets only the field whose stored value is unknown (AC-45).
const interfacePreferencesSchema = z.object({
  theme: z.enum(INTERFACE_THEMES).catch(DEFAULT_INTERFACE_PREFERENCES.theme),
  fontSize: z.enum(FONT_SIZES).catch(DEFAULT_INTERFACE_PREFERENCES.fontSize),
  underlineLinks: z.boolean().catch(DEFAULT_INTERFACE_PREFERENCES.underlineLinks),
})

/** What the browser stored, as preferences: no value, broken JSON or a non-object answers the defaults. */
export function parseInterfacePreferences(raw: string | null): InterfacePreferences {
  if (!raw) return DEFAULT_INTERFACE_PREFERENCES
  try {
    return interfacePreferencesSchema.parse(JSON.parse(raw))
  } catch {
    return DEFAULT_INTERFACE_PREFERENCES
  }
}

/** Puts the preferences on `<html>`: the `dark` class, `data-font-size` and `data-underline-links`. */
export function applyInterfacePreferences(root: HTMLElement, preferences: InterfacePreferences): void {
  const dark =
    preferences.theme === 'dark' ||
    (preferences.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)

  root.classList.toggle('dark', dark)
  root.style.colorScheme = dark ? 'dark' : 'light'

  if (preferences.fontSize === 'default') delete root.dataset.fontSize
  else root.dataset.fontSize = preferences.fontSize

  if (preferences.underlineLinks) root.dataset.underlineLinks = 'true'
  else delete root.dataset.underlineLinks
}

const readStoredPreferences = (): InterfacePreferences => {
  try {
    return parseInterfacePreferences(window.localStorage.getItem(INTERFACE_PREFERENCES_STORAGE_KEY))
  } catch {
    return DEFAULT_INTERFACE_PREFERENCES
  }
}

// The store `useSyncExternalStore` reads. `current` is the value of this tab, kept even when storage is blocked.
let current: InterfacePreferences | null = null
const listeners = new Set<() => void>()
const notify = () => {
  for (const listener of listeners) listener()
}

export const getInterfacePreferences = (): InterfacePreferences => {
  current ??= readStoredPreferences()
  return current
}

/** The server renders the defaults; the browser applies the stored ones before hydration (the init script). */
export const getServerInterfacePreferences = (): InterfacePreferences => DEFAULT_INTERFACE_PREFERENCES

export const subscribeInterfacePreferences = (listener: () => void): (() => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Applies at once, persists per device, and tells the subscribers. */
export const setInterfacePreferences = (patch: Partial<InterfacePreferences>): void => {
  current = { ...getInterfacePreferences(), ...patch }
  try {
    window.localStorage.setItem(INTERFACE_PREFERENCES_STORAGE_KEY, JSON.stringify(current))
  } catch {
    // Storage blocked (private mode, quota): the preference holds for this session only.
  }
  applyInterfacePreferences(document.documentElement, current)
  notify()
}

/** Reads storage again: another tab changed it, or the page loaded. */
export const refreshInterfacePreferencesFromStorage = (): void => {
  current = readStoredPreferences()
  applyInterfacePreferences(document.documentElement, current)
  notify()
}

// Runs in <head> before hydration, so it cannot import: it repeats `parseInterfacePreferences` and
// `applyInterfacePreferences`, and a parity test pins the two together.
export const INTERFACE_PREFERENCES_INIT_SCRIPT = `(function(){try{var d=document.documentElement;var p={};try{p=JSON.parse(localStorage.getItem('${INTERFACE_PREFERENCES_STORAGE_KEY}'))||{}}catch(e){}var t=p.theme==='light'||p.theme==='dark'?p.theme:'system';var dark=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);d.classList.toggle('dark',dark);d.style.colorScheme=dark?'dark':'light';if(p.fontSize==='small'||p.fontSize==='large'){d.dataset.fontSize=p.fontSize}if(p.underlineLinks===true){d.dataset.underlineLinks='true'}}catch(e){}})()`
