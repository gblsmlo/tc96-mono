import { getInitials } from '@tc96/helpers/initials'
import { Avatar, AvatarFallback } from '@tc96/ui/avatar'
import { Menu, MenuGroup, MenuGroupLabel, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from '@tc96/ui/menu'
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@tc96/ui/sidebar'
import { ChevronsUpDownIcon, LogOutIcon, SettingsIcon, SlidersHorizontalIcon } from 'lucide-react'
import type { ShellUser } from '../types'

/** The account menu at the foot of the sidebar: settings, preferences and sign-out. */
export function UserMenu({
  onSignOut,
  preferencesHref,
  settingsHref,
  user,
}: {
  onSignOut: () => void
  preferencesHref: string
  settingsHref: string
  user: ShellUser
}) {
  const { isMobile } = useSidebar()

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <Menu>
          <MenuTrigger render={<SidebarMenuButton size="lg" tooltip="Conta" />}>
            <Avatar className="size-8 text-xs">
              <AvatarFallback className="text-foreground">{getInitials(user.name)}</AvatarFallback>
            </Avatar>
            <span className="grid flex-1 text-start text-sm leading-tight">
              <span className="truncate font-medium">{user.name}</span>
              <span className="truncate text-xs">{user.email}</span>
            </span>
            <ChevronsUpDownIcon className="ms-auto" />
          </MenuTrigger>
          <MenuPopup align="end" className="min-w-56" side={isMobile ? 'bottom' : 'right'}>
            <MenuGroup>
              <MenuGroupLabel>Conta</MenuGroupLabel>
            </MenuGroup>
            <MenuItem render={<a href={settingsHref} />}>
              <SettingsIcon />
              Configurações
            </MenuItem>
            <MenuItem render={<a href={preferencesHref} />}>
              <SlidersHorizontalIcon />
              Preferências
            </MenuItem>
            <MenuSeparator />
            <MenuItem onClick={onSignOut}>
              <LogOutIcon />
              Sair
            </MenuItem>
          </MenuPopup>
        </Menu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
