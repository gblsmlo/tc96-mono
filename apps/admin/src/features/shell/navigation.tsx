import {
  BuildingIcon,
  CalendarDaysIcon,
  FileTextIcon,
  ListTodoIcon,
  NotebookPenIcon,
  SlidersHorizontalIcon,
  TagIcon,
  UserIcon,
  UsersIcon,
} from 'lucide-react'
import type { ShellNavGroup } from './types'

// The paths are strings, not typed `Link` targets: the task, agenda, note, document and members screens arrive in
// later layers, and a typed `to` for a route that does not exist yet would not compile.

/** The workspace's areas (AC-49 names the settings; these are where a member does the work). */
export const workspaceNavigation = (slug: string): ShellNavGroup[] => [
  {
    items: [
      { title: 'Tarefas', icon: <ListTodoIcon />, href: `/${slug}/tasks` },
      { title: 'Agenda', icon: <CalendarDaysIcon />, href: `/${slug}/agenda` },
      { title: 'Notas', icon: <NotebookPenIcon />, href: `/${slug}/notes` },
      { title: 'Documentos', icon: <FileTextIcon />, href: `/${slug}/documents` },
    ],
  },
]

/** The settings area, in this order and nothing else: nothing client-specific (AC-49). */
export const settingsNavigation = (slug: string): ShellNavGroup[] => [
  {
    label: 'Configurações',
    items: [
      { title: 'Perfil', icon: <UserIcon />, href: `/${slug}/settings/profile` },
      { title: 'Preferências', icon: <SlidersHorizontalIcon />, href: `/${slug}/settings/preferences` },
      { title: 'Workspace', icon: <BuildingIcon />, href: `/${slug}/settings/workspace` },
      { title: 'Membros', icon: <UsersIcon />, href: `/${slug}/settings/members` },
      { title: 'Tags', icon: <TagIcon />, href: `/${slug}/settings/tags` },
    ],
  },
]

/** Whether `pathname` is the item's page or below it. */
export const isActivePath = (pathname: string, href: string): boolean =>
  pathname === href || pathname.startsWith(`${href}/`)
