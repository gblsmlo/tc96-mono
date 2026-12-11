import { FileMagnifyingGlassIcon, LockIcon, MagnifyingGlassIcon, TrayIcon, WarningIcon } from '@phosphor-icons/react'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@tc96/ui/empty'
import { IconFrame } from '@tc96/ui/icon-frame'
import { cn } from '@tc96/ui/lib/cn'
import type { ReactNode } from 'react'
import {
  STATE_SURFACE_ICON_COLORS,
  STATE_SURFACE_ROLES,
  type StateSurfaceKind,
  type StateSurfaceProps,
} from '../../core'

const KIND_ICONS = {
  empty: TrayIcon,
  error: WarningIcon,
  'no-result': MagnifyingGlassIcon,
  'not-found': FileMagnifyingGlassIcon,
  permission: LockIcon,
} as const satisfies Record<StateSurfaceKind, typeof TrayIcon>

/**
 * The surface shown in place of data. The role is fixed by the kind: `alert` for `error` and `permission`, `status` for the others, with no `aria-live` and no override. It never fetches and never decides which kind applies.
 */
export function StateSurface({ actions, className, description, icon, kind, title }: StateSurfaceProps): ReactNode {
  const Icon = KIND_ICONS[kind]
  const iconColor = STATE_SURFACE_ICON_COLORS[kind]

  return (
    <Empty className={className} data-kind={kind} role={STATE_SURFACE_ROLES[kind]}>
      <EmptyHeader>
        {icon === null ? null : (
          <EmptyMedia>
            <IconFrame className={cn(!iconColor && 'bg-muted/60')} color={iconColor} shape="rounded" size="xl">
              {icon === undefined ? <Icon aria-hidden="true" /> : icon}
            </IconFrame>
          </EmptyMedia>
        )}
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      {actions ? <EmptyContent className="flex-row flex-wrap justify-center gap-2">{actions}</EmptyContent> : null}
    </Empty>
  )
}
