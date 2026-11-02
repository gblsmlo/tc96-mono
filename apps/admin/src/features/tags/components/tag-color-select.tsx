import { tagColors } from '@tc96/tags/contract/query'
import type { ComponentProps } from 'react'
import { tagColorLabels } from '../config/messages'

/** The palette as a native select: it is keyboard- and screen-reader-ready, and each option is named in text. */
export function TagColorSelect(props: Omit<ComponentProps<'select'>, 'className' | 'children'>) {
  return (
    <select
      className="h-9 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/24 disabled:opacity-64"
      {...props}
    >
      {tagColors.map((color) => (
        <option key={color} value={color}>
          {tagColorLabels[color]}
        </option>
      ))}
    </select>
  )
}
