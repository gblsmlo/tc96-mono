'use client'

import { DotsThreeIcon } from '@phosphor-icons/react'
import { Button } from '@tc96/ui/button'
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuSub,
  MenuSubPopup,
  MenuSubTrigger,
  MenuTrigger,
} from '@tc96/ui/menu'
import { Fragment, type ReactNode } from 'react'
import type { CollectionRowAction } from '../lib/row-actions'
import type { CollectionIcon } from '../types/parts'

export interface CollectionRowMenuProps<D> {
  actions: readonly CollectionRowAction<D>[]
  icons: Readonly<Record<string, CollectionIcon | undefined>>
  label: string
  onRun: (action: CollectionRowAction<D>, choice?: string) => void
}

export function CollectionRowMenu<D>({ actions, icons, label, onRun }: Readonly<CollectionRowMenuProps<D>>): ReactNode {
  return (
    <Menu>
      <MenuTrigger aria-label={label} render={<Button size="icon-sm" type="button" variant="ghost" />}>
        <DotsThreeIcon aria-hidden="true" />
      </MenuTrigger>
      <MenuPopup align="end">
        {actions.map((action, index) => {
          const Icon = action.icon === undefined ? undefined : icons[action.icon]
          const separated = action.tone === 'destructive' && index > 0 && actions[index - 1]?.tone !== 'destructive'
          return (
            <Fragment key={String(action.id)}>
              {separated ? <MenuSeparator /> : null}
              {action.choices === null ? (
                <MenuItem disabled={action.disabled} onClick={() => onRun(action)} variant={action.tone}>
                  {Icon === undefined ? null : <Icon />}
                  <span className="flex min-w-0 flex-col">
                    {action.label}
                    {action.disabledReason === undefined ? null : (
                      <span className="text-muted-foreground text-xs">{action.disabledReason}</span>
                    )}
                  </span>
                </MenuItem>
              ) : (
                <MenuSub>
                  <MenuSubTrigger disabled={action.disabled}>
                    {Icon === undefined ? null : <Icon />}
                    {action.label}
                  </MenuSubTrigger>
                  <MenuSubPopup>
                    {action.choices.map((choice) => (
                      <MenuItem key={choice.id} onClick={() => onRun(action, choice.id)}>
                        {choice.label}
                      </MenuItem>
                    ))}
                  </MenuSubPopup>
                </MenuSub>
              )}
            </Fragment>
          )
        })}
      </MenuPopup>
    </Menu>
  )
}
