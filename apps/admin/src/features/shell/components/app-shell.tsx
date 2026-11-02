import { Link } from '@tanstack/react-router'
import { Separator } from '@tc96/ui/separator'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from '@tc96/ui/sidebar'
import type { ReactNode } from 'react'
import { isActivePath, settingsNavigation, workspaceNavigation } from '../navigation'
import type { ShellUser } from '../types'
import { ShellNav } from './shell-nav'
import { UserMenu } from './user-menu'

/**
 * The frame of every workspace screen: a sidebar with the workspace's areas (or, inside the settings, the five
 * settings pages), the account menu, and the page. `pathname` marks the current page and picks the nav.
 */
export function AppShell({
  children,
  onSignOut,
  pathname,
  slug,
  user,
}: {
  children: ReactNode
  onSignOut: () => void
  pathname: string
  slug: string
  user: ShellUser
}) {
  const inSettings = isActivePath(pathname, `/${slug}/settings`)

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon" variant="inset">
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton render={<Link to="/" />} size="lg" tooltip="tc96">
                <span
                  aria-hidden
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground text-sm"
                >
                  T
                </span>
                <span className="truncate font-medium">tc96</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          <ShellNav
            groups={inSettings ? settingsNavigation(slug) : workspaceNavigation(slug)}
            label={inSettings ? 'Navegação das configurações' : 'Navegação principal'}
            pathname={pathname}
          />
        </SidebarContent>
        <SidebarFooter>
          <UserMenu
            onSignOut={onSignOut}
            preferencesHref={`/${slug}/settings/preferences`}
            settingsHref={`/${slug}/settings/profile`}
            user={user}
          />
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="min-w-0">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger aria-label="Alternar barra lateral" className="-ms-1" />
          <Separator className="me-2 h-4" orientation="vertical" />
        </header>
        <div className="flex flex-1 flex-col gap-4 p-4">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  )
}
