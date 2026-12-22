'use client'

import { PlusIcon } from '@phosphor-icons/react'
import { Button } from '@tc96/ui/button'
import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from '@tc96/ui/menu'
import type { ReactElement } from 'react'
import { RecordGroupAction } from '../composition/record-group-action/record-group-action'
import type { RecordGroupAdd as RecordGroupAddProps } from '../core'

export function RecordGroupAdd({
  disabled,
  icon: Icon = PlusIcon,
  items,
  label,
  onClick,
  onSelect,
}: Readonly<RecordGroupAddProps>): ReactElement | null {
  if (!items) {
    return <RecordGroupAction disabled={disabled} icon={Icon} label={label} onClick={onClick} />
  }
  if (items.length === 0) return null

  return (
    <Menu>
      <MenuTrigger aria-label={label} disabled={disabled} render={<Button size="icon-sm" variant="ghost" />}>
        <Icon aria-hidden="true" />
      </MenuTrigger>
      <MenuPopup align="end" aria-label={label} data-slot="record-group-add">
        {items.map((item, index) =>
          'type' in item ? (
            // biome-ignore lint/suspicious/noArrayIndexKey: a separator has no id
            <MenuSeparator key={`separator-${index}`} />
          ) : (
            <MenuItem key={item.id} onClick={() => onSelect?.(item.id)}>
              {item.icon}
              {item.label}
            </MenuItem>
          ),
        )}
      </MenuPopup>
    </Menu>
  )
}
