'use client'

import { Checkbox } from '@tc96/ui/checkbox'
import type { ComponentProps } from 'react'

export type CollectionHeaderSelectProps = ComponentProps<typeof Checkbox>

export function CollectionHeaderSelect(props: CollectionHeaderSelectProps) {
  return <Checkbox data-slot="collection-header-select" {...props} />
}
