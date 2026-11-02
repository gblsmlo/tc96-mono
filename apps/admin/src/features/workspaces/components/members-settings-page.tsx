import { useSuspenseQuery } from '@tanstack/react-query'
import { SettingsSection, SettingsSectionHeader, SettingsSectionTitle } from '@tc96/patterns'
import type { MemberRole } from '@tc96/workspaces/contract/query'
import { useState } from 'react'
import { PermissionSurface } from '../../core'
import { membersQueryOptions } from '../api/workspace-queries'
import { MemberRow, type MemberActions } from './member-row'

/**
 * `/$slug/settings/members`: the workspace's members, archived ones included. Every member reads the list; what a
 * row offers depends on the actor's role (see `MemberRow`). A 403 from any row shows the permission surface.
 */
export function MembersSettingsPage({ role, actions }: { role: MemberRole; actions?: MemberActions }) {
  const { data: members } = useSuspenseQuery(membersQueryOptions())
  const [denied, setDenied] = useState(false)

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-4">
      <SettingsSection
        header={
          <SettingsSectionHeader>
            <SettingsSectionTitle>Membros</SettingsSectionTitle>
          </SettingsSectionHeader>
        }
      >
        <ul className="flex flex-col divide-y">
          {members.map((member) => (
            <MemberRow
              actions={actions}
              actor={role}
              key={member.id}
              member={member}
              onDenied={() => setDenied(true)}
            />
          ))}
        </ul>
      </SettingsSection>
      {denied ? <PermissionSurface /> : null}
    </div>
  )
}
