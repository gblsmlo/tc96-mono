import type { RenderLink } from '@tc96/ui/render-anchor'
import type { ReactNode } from 'react'

export type ShellRenderLink = RenderLink

export interface ShellAction {
  icon?: ReactNode
  label: string
  onSelect: () => void
  variant?: 'default' | 'destructive'
}

export interface ShellNavSubItem {
  active?: boolean
  badge?: ReactNode
  href: string
  title: string
}

export interface ShellNavItem {
  actions?: ShellAction[]
  active?: boolean
  badge?: ReactNode
  href?: string
  icon?: ReactNode
  items?: ShellNavSubItem[]
  title: string
}

export interface ShellNavGroup {
  items: ShellNavItem[]
  label?: string
}

export interface ShellWorkspace {
  description?: string
  id: string
  logo?: ReactNode
  name: string
}

export interface ShellUser {
  avatarUrl?: string
  email: string
  name: string
}

export interface ShellBreadcrumbItem {
  href?: string
  label: string
}

export type ShellTheme = 'light' | 'dark' | 'system'

export interface ShellNotification {
  description?: string
  id: string
  time: string
  title: string
  unread?: boolean
}

export interface ShellLabels {
  account: string
  backToApp: string
  breadcrumb: string
  itemActions: (title: string) => string
  markAllRead: string
  navigation: string
  notifications: string
  notificationsEmpty: string
  notificationsTrigger: (unread: number) => string
  projects: string
  search: string
  searchClose: string
  searchEmpty: string
  searchNavigate: string
  searchOpen: string
  searchPlaceholder: string
  sections: string
  settingsNavigation: string
  signOut: string
  switchWorkspace: string
  theme: string
  themeDark: string
  themeLight: string
  themeSystem: string
  toggleSidebar: string
  unread: string
  workspaces: string
}

export type ShellSettings = { navigation: ShellNavGroup[] } & (
  { backHref: string; onBack?: never } | { backHref?: never; onBack: () => void }
)

export interface AppShellBaseProps {
  /** Content at the end of the header, usually buttons. */
  actions?: ReactNode
  /**
   * Breadcrumb after the sidebar trigger; the last item is the current page and the others collapse below `md`.
   */
  breadcrumbs?: ShellBreadcrumbItem[]
  /** The page content, rendered in the inset beside the sidebar. */
  children?: ReactNode
  /**
   * Initial open state of the sidebar when `open` is not controlled. The app reads the `sidebar_state` cookie to set it.
   */
  defaultOpen?: boolean
  /**
   * Overrides the texts of the shell; every visible or accessible text has a pt-BR default.
   */
  labels?: Partial<ShellLabels>
  /**
   * Navigation groups of the sidebar; an item with `items` opens a collapsible sub-list.
   */
  navigation: ShellNavGroup[]
  /** Called when the sidebar opens or collapses. */
  onOpenChange?: (open: boolean) => void
  /**
   * Called by the sign out action of the account menu; without it the action is not rendered.
   */
  onSignOut?: () => void
  /**
   * Called with the theme picked in the account menu; without it the theme group is not rendered.
   */
  onThemeChange?: (theme: ShellTheme) => void
  /** Called with the workspace id picked in the switcher. */
  onWorkspaceChange?: (workspaceId: string) => void
  /** Controlled open state of the sidebar. */
  open?: boolean
  /** Pads the content area. */
  padded?: boolean
  /** Wraps the content in a scroll area. */
  scrollArea?: boolean
  /**
   * Renders every link (navigation, sub items, breadcrumb) so the app router owns navigation; defaults to a plain anchor.
   */
  renderLink?: ShellRenderLink
  /**
   * Turns the sidebar into the settings level: a back action on top and the settings menu in place of the workspace switcher, navigation and account menu.
   */
  settings?: ShellSettings
  /**
   * The current theme, shown as selected in the account menu. The shell never applies a theme itself.
   */
  theme?: ShellTheme
  /** The signed-in person, shown in the account menu. */
  user: ShellUser
  /** Extra items of the account menu. */
  userActions?: ShellAction[]
  /** Id of the current workspace. */
  workspaceId: string
  /** The workspaces offered by the switcher. */
  workspaces: ShellWorkspace[]
}
