import { SettingsRow, SettingsSection, SettingsSectionHeader, SettingsSectionTitle } from '@tc96/patterns'
import type { ShellUser } from '../types'

/**
 * `/$slug/settings/profile`: the signed-in user's name and e-mail, as text. There is nothing to edit here, and no
 * input to suggest otherwise (AC-49).
 */
export function ProfilePage({ user }: { user: ShellUser }) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 py-4">
      <SettingsSection
        header={
          <SettingsSectionHeader>
            <SettingsSectionTitle>Perfil</SettingsSectionTitle>
          </SettingsSectionHeader>
        }
      >
        <SettingsRow endSlot={<span className="text-sm">{user.name}</span>} title="Nome" />
        <SettingsRow endSlot={<span className="text-sm">{user.email}</span>} title="E-mail" />
      </SettingsSection>
    </div>
  )
}
