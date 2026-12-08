import { GearIcon } from '@phosphor-icons/react'
import { Link, useLocation, useNavigate } from '@tanstack/react-router'
import { AppShellFloatingSidebar, type ShellBreadcrumbItem } from '@tc96/ui/blocks/shell/app-shell-floating-sidebar'
import type { ReactNode } from 'react'
import type { AdminSection } from '../config/navigation'
import { vocabulary } from '../config/vocabulary'

type AdminShellProps = {
  sections: readonly AdminSection[]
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
 * the account such as a failed sign-out.
 */
export function AdminShell({ sections, settings, user, onSignOut, notice, children }: AdminShellProps) {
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
      navigation={toGroup(sections)}
      onNavigate={(href) => void navigate({ to: href })}
      onSignOut={onSignOut}
      renderLink={renderRouterLink}
      scrollArea={false}
      settings={activeSettings ? { backHref: settings.backTo, navigation: toGroup(settings.sections) } : undefined}
      user={user}
      userActions={
        firstSettings
          ? [
              {
                icon: <GearIcon aria-hidden="true" />,
                label: vocabulary.shell.settings,
                onSelect: () => void navigate({ to: firstSettings.to }),
              },
            ]
          : undefined
      }
      workspaceId={vocabulary.shell.brand}
      workspaces={[{ id: vocabulary.shell.brand, name: vocabulary.shell.brand }]}
    >
      {children}
    </AppShellFloatingSidebar>
  )
}
