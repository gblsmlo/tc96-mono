import type { ReactNode } from 'react'

/** A destination of the shell: the workspace's areas and the settings pages are plain paths, active by prefix. */
export interface ShellNavItem {
  href: string
  icon?: ReactNode
  title: string
}

export interface ShellNavGroup {
  items: ShellNavItem[]
  label?: string
}

export interface ShellUser {
  email: string
  name: string
}
