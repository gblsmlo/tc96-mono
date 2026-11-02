import { SettingsRow, SettingsSection, SettingsSectionHeader, SettingsSectionTitle } from '@tc96/patterns'
import { Switch } from '@tc96/ui/switch'
import { useInterfacePreferences } from '../hooks/use-interface-preferences'
import type { FontSize, InterfaceTheme } from '../interface-preferences'
import { type PreferenceOption, PreferenceChoice } from './preference-choice'

const themeOptions: readonly PreferenceOption<InterfaceTheme>[] = [
  { label: 'Sistema', value: 'system' },
  { label: 'Claro', value: 'light' },
  { label: 'Escuro', value: 'dark' },
]

const fontSizeOptions: readonly PreferenceOption<FontSize>[] = [
  { label: 'Pequeno', value: 'small' },
  { label: 'Padrão', value: 'default' },
  { label: 'Grande', value: 'large' },
]

/** Theme, font size and link underline: they apply at once and stay on this device (AC-44). */
export function PreferencesPage() {
  const { preferences, setPreferences } = useInterfacePreferences()

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 py-4">
      <SettingsSection
        header={
          <SettingsSectionHeader>
            <SettingsSectionTitle>Interface e tema</SettingsSectionTitle>
          </SettingsSectionHeader>
        }
      >
        <SettingsRow
          description="Escolha o esquema de cores da interface"
          endSlot={
            <PreferenceChoice
              ariaLabel="Tema da interface"
              items={themeOptions}
              onValueChange={(theme) => setPreferences({ theme })}
              value={preferences.theme}
            />
          }
          title="Tema da interface"
        />
        <SettingsRow
          description="Ajusta o tamanho do texto no app inteiro"
          endSlot={
            <PreferenceChoice
              ariaLabel="Tamanho da fonte"
              items={fontSizeOptions}
              onValueChange={(fontSize) => setPreferences({ fontSize })}
              value={preferences.fontSize}
            />
          }
          title="Tamanho da fonte"
        />
        <SettingsRow
          description="Sempre sublinha os links das listas"
          endSlot={
            <Switch
              aria-label="Sublinhar links"
              checked={preferences.underlineLinks}
              onCheckedChange={(underlineLinks) => setPreferences({ underlineLinks })}
            />
          }
          title="Sublinhar links"
        />
      </SettingsSection>
    </div>
  )
}
