import { GearIcon, PlusIcon } from '@phosphor-icons/react'
import { Link, useLocation, useNavigate } from '@tanstack/react-router'
import { AppShellFloatingSidebar, type ShellBreadcrumbItem } from '@tc96/ui/blocks/shell/app-shell-floating-sidebar'
import type { ReactNode } from 'react'
import type { AdminSection } from '../config/navigation'
import { vocabulary } from '../config/vocabulary'

/**
 * The organizations of the signed-in person, for the switcher at the top of the sidebar: `activeId` is the one the
 * session works on (`null` before the first is created), `onSwitch` makes another one active, and `onCreate` opens the
 * screen that creates one.
 */
export type ShellOrganizations = {
  items: readonly { id: string; name: string }[]
  activeId: string | null
  onSwitch: (id: string) => void
  onCreate: () => void
}

type AdminShellProps = {
  sections: readonly AdminSection[]
  organizations?: ShellOrganizations
  settings: { sections: readonly AdminSection[]; backTo: string }
  user: { name: string; email: string }
  onSignOut: () => void
  notice?: ReactNode
  children: ReactNode
}

const isUnder = (pathname: string, to: string) => pathname === to || pathname.startsWith(`${to}/`)

const renderRouterLink = (href: string) => <Link to={href} />

const crumb = (pathname: string, section: AdminSection | undefined): ShellBreadcrumbItem[] =>
  section ? [pathname === section.to ? { label: section.label } : { href: section.to, label: section.label }] : []

/**
 * The frame that stays while the person moves between the admin's signed-in screens: the floating sidebar of
 * `@tc96/ui` with the brand, the sections and the account menu (who is signed in, Configurações, Sair), and a header
 * with the breadcrumb of the active section. On a page under a settings section the sidebar shows the settings
 * navigation instead, with a way back. It knows no capability: the private layout route (`routes/_authed/route.tsx`)
 * passes the sections and the account. The shell does not scroll; each screen is a `PageMain`, through
 * `WorkspaceLayout`, that scrolls its own content under its header. `notice` sits in the header, for a message about
 * the account such as a failed sign-out. With `organizations`, the switcher at the top of the sidebar shows the active
 * organization and lists the others, and the account menu offers to create one; without any, it shows the brand.
 */
export function AdminShell({ sections, organizations, settings, user, onSignOut, notice, children }: AdminShellProps) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const toGroup = (list: readonly AdminSection[]) => [
    {
      items: list.map(({ to, label, icon: SectionIcon }) => ({
        active: isUnder(pathname, to),
        href: to,
        icon: <SectionIcon aria-hidden="true" />,
        title: label,
      })),
    },
  ]
  const firstSettings = settings.sections[0]
  const workspaces = organizations?.items.length
    ? organizations.items.map(({ id, name }) => ({ id, name }))
    : [{ id: vocabulary.shell.brand, name: vocabulary.shell.brand }]
  const workspaceId = organizations?.activeId ?? workspaces[0]?.id ?? vocabulary.shell.brand
  const accountActions = [
    ...(firstSettings
      ? [
          {
            icon: <GearIcon aria-hidden="true" />,
            label: vocabulary.shell.settings,
            onSelect: () => void navigate({ to: firstSettings.to }),
          },
        ]
      : []),
    ...(organizations
      ? [
          {
            icon: <PlusIcon aria-hidden="true" />,
            label: vocabulary.shell.organizations.create,
            onSelect: organizations.onCreate,
          },
        ]
      : []),
  ]
  const activeSettings = settings.sections.find((section) => isUnder(pathname, section.to))
  const breadcrumbs = activeSettings
    ? [{ label: vocabulary.shell.settings }, ...crumb(pathname, activeSettings)]
    : crumb(
        pathname,
        sections.find((section) => isUnder(pathname, section.to)),
      )

  return (
    <AppShellFloatingSidebar
      actions={notice}
      breadcrumbs={breadcrumbs}
      labels={{
        switchWorkspace: vocabulary.shell.organizations.switch,
        workspaces: vocabulary.shell.organizations.group,
      }}
      navigation={toGroup(sections)}
      onNavigate={(href) => void navigate({ to: href })}
      onSignOut={onSignOut}
      onWorkspaceChange={organizations?.onSwitch}
      renderLink={renderRouterLink}
      scrollArea={false}
      settings={activeSettings ? { backHref: settings.backTo, navigation: toGroup(settings.sections) } : undefined}
      user={user}
      userActions={accountActions.length > 0 ? accountActions : undefined}
      workspaceId={workspaceId}
      workspaces={workspaces}
    >
      {children}
    </AppShellFloatingSidebar>
  )
}
