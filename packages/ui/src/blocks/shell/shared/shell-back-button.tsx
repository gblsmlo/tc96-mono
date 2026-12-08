'use client'

import { ArrowLeftIcon } from '@phosphor-icons/react'
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@tc96/ui/sidebar'
import type { ReactElement } from 'react'
import type { ShellLabels, ShellRenderLink, ShellSettings } from './types'

export interface ShellBackButtonProps {
  /** The texts of the shell. */
  labels: ShellLabels
  /** Renders the back link when `settings.backHref` is set. */
  renderLink: ShellRenderLink
  /** The settings level, which carries either `backHref` or `onBack`. */
  settings: ShellSettings
}

/**
 * The settings back action: a link through `renderLink` or a button, depending on the `settings` shape.
 */
export function ShellBackButton({ labels, renderLink, settings }: Readonly<ShellBackButtonProps>): ReactElement {
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          onClick={settings.onBack}
          render={settings.backHref ? renderLink(settings.backHref) : undefined}
          tooltip={labels.backToApp}
          type={settings.backHref ? undefined : 'button'}
        >
          <ArrowLeftIcon aria-hidden="true" />
          <span>{labels.backToApp}</span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
