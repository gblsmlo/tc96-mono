import type { ReactNode } from 'react'

type AdminShellProps = {
  brand: ReactNode
  navigation: ReactNode
  account: ReactNode
  children: ReactNode
}

/**
 * The frame that stays while the person moves between the admin's signed-in screens: the brand, the sections and the
 * account (who is signed in, the way out) above the screen. It knows no capability: the private layout route
 * (`routes/_authed/route.tsx`) passes each part, and each screen draws its own title inside, through `WorkspaceLayout`.
 */
export function AdminShell({ brand, navigation, account, children }: AdminShellProps) {
  return (
    <div className="min-h-svh">
      <header className="flex items-center gap-4 border-b px-6 py-3">
        {brand}
        <nav className="flex gap-3 text-sm">{navigation}</nav>
        <div className="ml-auto flex items-center gap-3 text-sm">{account}</div>
      </header>
      {children}
    </div>
  )
}
