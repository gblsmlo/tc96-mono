'use client'

import { CaretDownIcon, CaretUpDownIcon, CaretUpIcon } from '@phosphor-icons/react'
import { Button } from '@tc96/ui/button'
import type { ReactNode } from 'react'

export interface CollectionSortHeaderProps {
  align?: 'end' | 'start' | undefined
  ariaLabel?: string
  direction: 'asc' | 'desc' | false
  label: ReactNode
  onSort: () => void
}

const directionIcons = {
  asc: CaretUpIcon,
  desc: CaretDownIcon,
} as const

export function CollectionSortHeader({
  align,
  ariaLabel,
  direction,
  label,
  onSort,
}: Readonly<CollectionSortHeaderProps>) {
  const Icon = direction ? directionIcons[direction] : CaretUpDownIcon
  return (
    <Button
      aria-label={ariaLabel}
      className={align === 'end' ? '-me-[calc(--spacing(2)-1px)]' : '-ms-[calc(--spacing(2)-1px)]'}
      data-slot="collection-sort-header"
      data-sorted={direction || undefined}
      onClick={onSort}
      size="xs"
      type="button"
      variant="ghost"
    >
      {label}
      <Icon aria-hidden="true" className={direction ? undefined : 'text-muted-foreground'} />
    </Button>
  )
}
