import { zodResolver } from '@hookform/resolvers/zod'
import { useSuspenseQuery } from '@tanstack/react-query'
import { SettingsRow, SettingsSection, SettingsSectionHeader, SettingsSectionTitle } from '@tc96/patterns'
import { Input } from '@tc96/ui/input'
import {
  canManageWorkspace,
  type MemberRole,
  type RenameWorkspaceInput,
  renameWorkspaceInput,
} from '@tc96/workspaces/contract/query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { NotFoundSurface, PermissionSurface, problemMessage, toProblem } from '../../core'
import { type RenameWorkspace, useRenameWorkspace } from '../api/workspace-mutations'
import { workspaceQueryOptions } from '../api/workspace-queries'
import { settingsMessages, validationMessage } from '../config/messages'
import { FieldRow } from './field-row'

/**
 * `/$slug/settings/workspace`: the workspace's name, saved on leaving the field, and its address as text (AC-15).
 * Owners and admins edit; a member sees the name read-only. The api stays the authority: a refused rename (403)
 * shows the permission surface and puts the stored name back (AC-16). React Hook Form owns the capture; the
 * contract's `renameWorkspaceInput` validates, so the rule is the contract's (ADR-0006).
 */
export function WorkspaceSettingsPage({ role, rename }: { role: MemberRole; rename?: RenameWorkspace }) {
  const { data: workspace } = useSuspenseQuery(workspaceQueryOptions())
  const mutation = useRenameWorkspace(rename)
  const [denied, setDenied] = useState(false)
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<RenameWorkspaceInput>({
    resolver: zodResolver(renameWorkspaceInput),
    defaultValues: { name: workspace?.name ?? '' },
  })

  if (!workspace) return <NotFoundSurface />

  // Runs on leaving the field. The resolver trims, so an edit that only moves whitespace is "unchanged": nothing is sent.
  const save = handleSubmit(async ({ name }) => {
    if (name === workspace.name) return reset({ name })
    try {
      const saved = await mutation.mutateAsync({ name })
      setDenied(false)
      reset({ name: saved.name })
    } catch (error) {
      const problem = toProblem(error)
      reset({ name: workspace.name })
      if (problem.status === 403) setDenied(true)
      else setError('root.server', { message: problemMessage(problem, settingsMessages) })
    }
  })

  const nameField = register('name', { onBlur: () => void save() })
  const nameError = errors.name ? validationMessage('name', errors.name.type) : undefined

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-4">
      <SettingsSection
        header={
          <SettingsSectionHeader>
            <SettingsSectionTitle>Workspace</SettingsSectionTitle>
          </SettingsSectionHeader>
        }
      >
        <form className="p-4" noValidate onSubmit={(event) => event.preventDefault()}>
          <FieldRow error={nameError} label="Nome do workspace">
            <Input
              aria-invalid={Boolean(errors.name)}
              autoComplete="organization"
              readOnly={!canManageWorkspace(role)}
              type="text"
              {...nameField}
            />
          </FieldRow>
          {errors.root?.server ? (
            <p className="mt-2 text-destructive-foreground text-sm" role="alert">
              {errors.root.server.message}
            </p>
          ) : null}
        </form>
        <SettingsRow
          description="O endereço é definido na criação e não pode ser alterado."
          endSlot={<span className="font-mono text-sm">{workspace.slug}</span>}
          title="Endereço"
        />
      </SettingsSection>
      {denied ? <PermissionSurface /> : null}
    </div>
  )
}
