import { SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@tc96/ui/sidebar'
import { useId } from 'react'
import { isActivePath } from '../navigation'
import type { ShellNavGroup } from '../types'

function ShellNavSection({ group, pathname }: { group: ShellNavGroup; pathname: string }) {
  const labelId = useId()

  return (
    <SidebarGroup>
      {group.label ? <SidebarGroupLabel id={labelId}>{group.label}</SidebarGroupLabel> : null}
      <SidebarMenu aria-labelledby={group.label ? labelId : undefined}>
        {group.items.map((item) => {
          const active = isActivePath(pathname, item.href)
          return (
            <SidebarMenuItem key={item.href}>
              <SidebarMenuButton
                aria-current={active ? 'page' : undefined}
                isActive={active}
                render={<a href={item.href} />}
                tooltip={item.title}
              >
                {item.icon}
                <span>{item.title}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )
        })}
      </SidebarMenu>
    </SidebarGroup>
  )
}

/** The groups of links of the sidebar; `pathname` marks the current page. */
export function ShellNav({
  groups,
  label = 'Navegação principal',
  pathname,
}: {
  groups: ShellNavGroup[]
  label?: string
  pathname: string
}) {
  return (
    <nav aria-label={label}>
      {groups.map((group, index) => (
        <ShellNavSection group={group} key={group.label ?? index} pathname={pathname} />
      ))}
    </nav>
  )
}
