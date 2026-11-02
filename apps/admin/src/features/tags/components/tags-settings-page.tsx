import { useSuspenseQuery } from '@tanstack/react-query'
import { SettingsSection, SettingsSectionHeader, SettingsSectionTitle, StateSurface } from '@tc96/patterns'
import { canManageWorkspace, type MemberRole } from '@tc96/workspaces/contract/query'
import { useState } from 'react'
import { PermissionSurface } from '../../core'
import type { CreateTag } from '../api/tags-mutations'
import { tagsQueryOptions } from '../api/tags-queries'
import { TagCreateForm } from './tag-create-form'
import { TagRow, type TagActions } from './tag-row'

/**
 * `/$slug/settings/tags`: the workspace's tag catalog. Every member reads it; owners and admins create, rename,
 * recolor and remove tags, and a member sees the list with no edit action (AC-39). The api stays the authority: a
 * 403 from any write shows the permission surface.
 */
export function TagsSettingsPage({
  role,
  actions,
  create,
}: {
  role: MemberRole
  actions?: TagActions
  create?: CreateTag
}) {
  const { data: tags } = useSuspenseQuery(tagsQueryOptions())
  const [denied, setDenied] = useState(false)
  const editable = canManageWorkspace(role)

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-4">
      <SettingsSection
        header={
          <SettingsSectionHeader>
            <SettingsSectionTitle>Tags</SettingsSectionTitle>
          </SettingsSectionHeader>
        }
      >
        {editable ? <TagCreateForm create={create} onDenied={() => setDenied(true)} /> : null}
        {tags.length === 0 ? (
          <StateSurface
            description={editable ? 'Crie uma tag para organizar tarefas e compromissos.' : null}
            kind="empty"
            title="Nenhuma tag por aqui"
          />
        ) : (
          <ul className="flex flex-col divide-y">
            {tags.map((tag) => (
              <TagRow actions={actions} editable={editable} key={tag.id} onDenied={() => setDenied(true)} tag={tag} />
            ))}
          </ul>
        )}
      </SettingsSection>
      {denied ? <PermissionSurface /> : null}
    </div>
  )
}
