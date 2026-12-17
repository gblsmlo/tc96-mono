import {
  CheckSquareIcon,
  EnvelopeSimpleIcon,
  FileTextIcon,
  type Icon,
  IdentificationBadgeIcon,
  ShieldCheckIcon,
  UsersFourIcon,
  UsersIcon,
} from '@phosphor-icons/react'
import { vocabulary } from './vocabulary'

export type AdminSection = { to: string; label: string; icon: Icon }

/** The sections of the signed-in admin, in the order the sidebar shows them. */
export const NAVIGATION: readonly AdminSection[] = [
  { to: '/tasks', label: vocabulary.navigation.tasks, icon: CheckSquareIcon },
  { to: '/documents', label: vocabulary.navigation.documents, icon: FileTextIcon },
  { to: '/platform', label: vocabulary.navigation.platform, icon: ShieldCheckIcon },
]

/**
 * The settings of the organization. A page under one of these sections turns the sidebar into the settings
 * navigation, whose back button leads to `SETTINGS_BACK`; the account menu opens the first one.
 */
export const SETTINGS_NAVIGATION: readonly AdminSection[] = [
  { to: '/users', label: vocabulary.navigation.members, icon: UsersIcon },
  { to: '/members', label: vocabulary.navigation.roles, icon: IdentificationBadgeIcon },
  { to: '/invitations', label: vocabulary.navigation.invitations, icon: EnvelopeSimpleIcon },
  { to: '/workspaces', label: vocabulary.navigation.workspaces, icon: UsersFourIcon },
]

export const SETTINGS_BACK = '/tasks'
