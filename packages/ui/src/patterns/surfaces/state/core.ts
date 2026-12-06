import type { ReactNode } from 'react'

export const STATE_SURFACE_KINDS = ['empty', 'no-result', 'error', 'permission', 'not-found'] as const

export type StateSurfaceKind = (typeof STATE_SURFACE_KINDS)[number]

export type StateGuardState = 'data' | 'loading' | StateSurfaceKind

export type StateSurfaceRole = 'alert' | 'status'

export const STATE_SURFACE_ROLES = {
  empty: 'status',
  error: 'alert',
  'no-result': 'status',
  'not-found': 'status',
  permission: 'alert',
} as const satisfies Record<StateSurfaceKind, StateSurfaceRole>

export const STATE_SURFACE_ICON_COLORS: Partial<Record<StateSurfaceKind, string>> = {
  error: 'var(--destructive)',
  permission: 'var(--destructive)',
}

export interface StateSurfaceProps {
  /** Consumer content in a row under the text, such as buttons; without it no row renders. */
  actions?: ReactNode
  /** Classes added to the root after its base classes. */
  className?: string
  /** Text under the title; there is no default text. */
  description: ReactNode
  /** Replaces the icon inside the frame; `null` removes the frame. */
  icon?: ReactNode
  /** Sets the role, the default icon and the color of the frame. */
  kind: StateSurfaceKind
  /** Title of the surface; there is no default text. */
  title: ReactNode
}

export type StateGuardProps = {
  /** Content that mounts only when `state` is `"data"`. */
  children: ReactNode
} & (
  | {
      /** `"data"` renders the children as they are. */
      state: 'data'
      /** Optional and ignored in `"data"`. */
      surface?: Omit<StateSurfaceProps, 'kind'>
    }
  | {
      /** `"loading"` renders the loading block and hides the children. */
      state: 'loading'
      /** Loading block texts; `title` is required and `icon` and `actions` are not accepted. */
      surface: Pick<StateSurfaceProps, 'className' | 'title'> & {
        description?: ReactNode
      }
    }
  | {
      /** One of the five kinds renders a `StateSurface` of that kind. */
      state: StateSurfaceKind
      /** Props of the `StateSurface`, without its `kind`. */
      surface: Omit<StateSurfaceProps, 'kind'>
    }
)
